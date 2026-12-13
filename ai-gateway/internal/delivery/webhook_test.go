package delivery

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/thinkbuild/ai-gateway/internal/artifacts"
)

func TestWebhookDeliverer(t *testing.T) {
	signer, _ := artifacts.NewSigner("k1", map[string]string{"k1": "webhook-secret"})

	t.Run("retries and delivers with valid signature", func(t *testing.T) {
		var calls atomic.Int32
		var gotSig string

		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if calls.Add(1) == 1 {
				w.WriteHeader(http.StatusBadGateway)
				return
			}
			gotSig = r.Header.Get("X-Signature-256")
			_, _ = io.ReadAll(r.Body)
			w.WriteHeader(http.StatusOK)
		}))
		defer srv.Close()

		dlq := &MemoryDLQ{}
		wd := NewWebhookDeliverer(signer, dlq, 3, 5*time.Millisecond)

		payload := map[string]any{"run_id": "run_1", "status": "completed"}
		if err := wd.Deliver(context.Background(), "t1", srv.URL, payload); err != nil {
			t.Fatalf("Deliver failed: %v", err)
		}
		if !signer.Verify(payload, gotSig) {
			t.Fatalf("expected valid X-Signature-256, got %q", gotSig)
		}
		if len(dlq.Entries) != 0 {
			t.Fatal("expected empty DLQ on success")
		}
	})

	t.Run("pushes to DLQ after exhausting retries", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusServiceUnavailable)
		}))
		defer srv.Close()

		dlq := &MemoryDLQ{}
		wd := NewWebhookDeliverer(signer, dlq, 2, 5*time.Millisecond)

		if err := wd.Deliver(context.Background(), "t1", srv.URL, map[string]any{"run_id": "run_2"}); err == nil {
			t.Fatal("expected error when webhook always fails")
		}
		if len(dlq.Entries) != 1 || dlq.Entries[0].Attempts != 2 {
			t.Fatalf("expected 1 DLQ entry with 2 attempts, got %+v", dlq.Entries)
		}
	})
}
