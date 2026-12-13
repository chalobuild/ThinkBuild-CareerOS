package api

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

type fakeLimiter struct {
	allowed   bool
	remaining int
	err       error
}

func (f *fakeLimiter) Allow(_ context.Context, _ string, _ int, _ time.Duration) (bool, int, error) {
	return f.allowed, f.remaining, f.err
}

func TestAPIKeyAuth(t *testing.T) {
	keys := ParseAPIKeys("careeros:secret-123,mobile:secret-456")

	okHandler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(TenantFromContext(r.Context())))
	})

	protected := APIKeyAuth(keys)(okHandler)

	t.Run("missing key returns 401", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/v1/generate", nil)
		rec := httptest.NewRecorder()
		protected.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rec.Code)
		}
	})

	t.Run("valid X-API-Key sets tenant in context", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/v1/generate", nil)
		req.Header.Set("X-API-Key", "secret-123")
		rec := httptest.NewRecorder()
		protected.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK || rec.Body.String() != "careeros" {
			t.Fatalf("code=%d body=%q", rec.Code, rec.Body.String())
		}
	})

	t.Run("valid Bearer token sets tenant in context", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/v1/generate", nil)
		req.Header.Set("Authorization", "Bearer secret-456")
		rec := httptest.NewRecorder()
		protected.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK || rec.Body.String() != "mobile" {
			t.Fatalf("code=%d body=%q", rec.Code, rec.Body.String())
		}
	})
}

func TestRateLimit(t *testing.T) {
	okHandler := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	t.Run("blocks when over limit", func(t *testing.T) {
		mw := RateLimit(&fakeLimiter{allowed: false, remaining: 0}, 10, time.Minute)(okHandler)
		req := httptest.NewRequest(http.MethodPost, "/v1/generate", nil)
		rec := httptest.NewRecorder()
		mw.ServeHTTP(rec, req)
		if rec.Code != http.StatusTooManyRequests {
			t.Fatalf("expected 429, got %d", rec.Code)
		}
	})

	t.Run("fails open when redis errors", func(t *testing.T) {
		mw := RateLimit(&fakeLimiter{err: errors.New("redis timeout")}, 10, time.Minute)(okHandler)
		req := httptest.NewRequest(http.MethodPost, "/v1/generate", nil)
		rec := httptest.NewRecorder()
		mw.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("expected fail-open 200, got %d", rec.Code)
		}
	})
}
