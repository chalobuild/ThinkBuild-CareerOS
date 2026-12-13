package gateway

import (
	"context"
	"errors"
	"net/http"
	"sync"
	"testing"
	"time"
)

type stubProvider struct {
	mu       sync.Mutex
	calls    int
	failures int
	err      error
	resp     GenerateResponse
}

func (s *stubProvider) Generate(_ context.Context, _ GenerateRequest) (GenerateResponse, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.calls++
	if s.calls <= s.failures {
		return GenerateResponse{}, s.err
	}
	return s.resp, nil
}

func TestRetryProvider(t *testing.T) {
	t.Run("retries on 429 and succeeds", func(t *testing.T) {
		stub := &stubProvider{
			failures: 2,
			err:      &UpstreamError{Provider: "gemini", StatusCode: http.StatusTooManyRequests, Retryable: true},
			resp:     GenerateResponse{Text: "ok"},
		}
		rp := WithRetry(stub, 3, 5*time.Millisecond)

		got, err := rp.Generate(context.Background(), GenerateRequest{Prompt: "hi"})
		if err != nil {
			t.Fatalf("expected success after retries, got %v", err)
		}
		if got.Text != "ok" || stub.calls != 3 {
			t.Fatalf("got=%+v calls=%d", got, stub.calls)
		}
	})

	t.Run("does not retry on 400", func(t *testing.T) {
		stub := &stubProvider{
			failures: 3,
			err:      &UpstreamError{Provider: "gemini", StatusCode: http.StatusBadRequest, Retryable: false},
		}
		rp := WithRetry(stub, 3, 5*time.Millisecond)

		if _, err := rp.Generate(context.Background(), GenerateRequest{Prompt: "hi"}); err == nil {
			t.Fatal("expected error, got nil")
		}
		if stub.calls != 1 {
			t.Fatalf("expected 1 call (no retries on 400), got %d", stub.calls)
		}
	})

	t.Run("respects cancelled context during backoff", func(t *testing.T) {
		stub := &stubProvider{
			failures: 3,
			err:      &UpstreamError{Provider: "gemini", StatusCode: http.StatusServiceUnavailable, Retryable: true},
		}
		rp := WithRetry(stub, 3, 2*time.Second)

		ctx, cancel := context.WithCancel(context.Background())
		cancel()

		if _, err := rp.Generate(ctx, GenerateRequest{Prompt: "hi"}); !errors.Is(err, context.Canceled) {
			t.Fatalf("expected context.Canceled, got %v", err)
		}
	})
}

func TestCircuitBreaker(t *testing.T) {
	now := time.Now()
	stub := &stubProvider{
		failures: 2,
		err:      &UpstreamError{Provider: "gemini", StatusCode: http.StatusBadGateway, Retryable: true},
		resp:     GenerateResponse{Text: "recovered"},
	}

	cb := WithCircuitBreaker(stub, 2, 10*time.Second)
	cb.now = func() time.Time { return now }

	// Two failures trip the breaker open.
	for i := 0; i < 2; i++ {
		if _, err := cb.Generate(context.Background(), GenerateRequest{Prompt: "hi"}); err == nil {
			t.Fatal("expected failure")
		}
	}

	// Next call fails fast without calling underlying provider.
	if _, err := cb.Generate(context.Background(), GenerateRequest{Prompt: "hi"}); !errors.Is(err, ErrCircuitOpen) {
		t.Fatalf("expected ErrCircuitOpen, got %v", err)
	}
	if stub.calls != 2 {
		t.Fatalf("expected underlying provider not to be called while open; calls=%d", stub.calls)
	}

	// Advance clock past cooldown -> half-open probe succeeds and closes circuit.
	now = now.Add(11 * time.Second)
	got, err := cb.Generate(context.Background(), GenerateRequest{Prompt: "hi"})
	if err != nil {
		t.Fatalf("expected recovery after cooldown, got %v", err)
	}
	if got.Text != "recovered" {
		t.Fatalf("unexpected response: %+v", got)
	}
}

func TestFallbackProvider(t *testing.T) {
	primary := &stubProvider{
		failures: 1,
		err:      &UpstreamError{Provider: "gemini", StatusCode: http.StatusServiceUnavailable, Retryable: true},
	}
	secondary := &stubProvider{
		resp: GenerateResponse{Text: "from-model-garden", Model: "llama-3.3"},
	}

	fb := NewFallbackProvider(primary, secondary)
	got, err := fb.Generate(context.Background(), GenerateRequest{Prompt: "hi"})
	if err != nil {
		t.Fatalf("expected fallback to succeed, got %v", err)
	}
	if got.Text != "from-model-garden" {
		t.Fatalf("unexpected response: %+v", got)
	}
}
