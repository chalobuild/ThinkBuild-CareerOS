package delivery

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"time"

	"github.com/thinkbuild/ai-gateway/internal/artifacts"
)

type DLQEntry struct {
	TenantID  string    `json:"tenant_id"`
	TargetURL string    `json:"target_url"`
	Payload   any       `json:"payload"`
	LastError string    `json:"last_error"`
	Attempts  int       `json:"attempts"`
	CreatedAt time.Time `json:"created_at"`
}

// DLQStore records failed webhook deliveries for later replay.
type DLQStore interface {
	Push(ctx context.Context, entry DLQEntry) error
}

type MemoryDLQ struct {
	mu      sync.Mutex
	Entries []DLQEntry
}

func (m *MemoryDLQ) Push(_ context.Context, entry DLQEntry) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.Entries = append(m.Entries, entry)
	return nil
}

// WebhookDeliverer sends HMAC-signed JSON callbacks with retries and DLQ fallback.
type WebhookDeliverer struct {
	client      *http.Client
	signer      *artifacts.Signer
	dlq         DLQStore
	maxAttempts int
	baseDelay   time.Duration
}

func NewWebhookDeliverer(signer *artifacts.Signer, dlq DLQStore, maxAttempts int, baseDelay time.Duration) *WebhookDeliverer {
	if maxAttempts < 1 {
		maxAttempts = 3
	}
	if baseDelay <= 0 {
		baseDelay = 200 * time.Millisecond
	}
	return &WebhookDeliverer{
		client:      &http.Client{Timeout: 10 * time.Second},
		signer:      signer,
		dlq:         dlq,
		maxAttempts: maxAttempts,
		baseDelay:   baseDelay,
	}
}

func (w *WebhookDeliverer) Deliver(ctx context.Context, tenantID, targetURL string, payload any) error {
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	sig := ""
	if w.signer != nil {
		sig, _ = w.signer.Sign(payload)
	}

	var lastErr error
	for attempt := 1; attempt <= w.maxAttempts; attempt++ {
		if attempt > 1 {
			wait := w.baseDelay << (attempt - 2)
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(wait):
			}
		}

		req, err := http.NewRequestWithContext(ctx, http.MethodPost, targetURL, bytes.NewReader(body))
		if err != nil {
			lastErr = err
			break
		}
		req.Header.Set("Content-Type", "application/json")
		if sig != "" {
			req.Header.Set("X-Signature-256", sig)
		}

		resp, err := w.client.Do(req)
		if err == nil {
			resp.Body.Close()
			if resp.StatusCode >= 200 && resp.StatusCode < 300 {
				return nil
			}
			lastErr = fmt.Errorf("webhook returned status %d", resp.StatusCode)
		} else {
			lastErr = err
		}
	}

	if w.dlq != nil {
		_ = w.dlq.Push(ctx, DLQEntry{
			TenantID:  tenantID,
			TargetURL: targetURL,
			Payload:   payload,
			LastError: lastErr.Error(),
			Attempts:  w.maxAttempts,
			CreatedAt: time.Now().UTC(),
		})
	}
	return lastErr
}
