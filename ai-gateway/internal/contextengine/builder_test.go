package contextengine

import (
	"slices"
	"strings"
	"testing"

	"github.com/thinkbuild/ai-gateway/internal/artifacts"
	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
)

func TestContextBuilder(t *testing.T) {
	b := NewBuilder(NewApproxTokenCounter())

	t.Run("omits stale report and redacts PII", func(t *testing.T) {
		req := v1.ChatTurnRequest{
			Message: v1.IncomingMessage{Content: "What is my score?"},
			Pinned: v1.PinnedState{
				Resume: &v1.PinnedResume{VersionID: "v2", Text: "Alice alice@example.edu Go developer"},
				Report: &v1.PinnedReport{ForResumeVersion: "v1", Payload: map[string]any{"score": 55}},
			},
		}

		res, err := b.Build(req, 4000, 10)
		if err != nil {
			t.Fatalf("Build failed: %v", err)
		}
		if !slices.Contains(res.Stats.StaleIgnored, "report:v1") {
			t.Fatalf("expected stale report:v1 in StaleIgnored, got %v", res.Stats.StaleIgnored)
		}
		if strings.Contains(res.Messages[0].Text, "alice@example.edu") {
			t.Fatal("expected resume email to be redacted")
		}
	})

	t.Run("rejects tampered report signature", func(t *testing.T) {
		signer, _ := artifacts.NewSigner("k1", map[string]string{"k1": "secret"})
		signedBuilder := NewBuilder(NewApproxTokenCounter()).WithSigner(signer)

		req := v1.ChatTurnRequest{
			Message: v1.IncomingMessage{Content: "What is my score?"},
			Pinned: v1.PinnedState{
				Resume: &v1.PinnedResume{VersionID: "v1", Text: "Alice Go developer"},
				Report: &v1.PinnedReport{
					ForResumeVersion: "v1",
					Payload:          map[string]any{"final_score": 99},
					Signature:        "k1.forgedsignature",
				},
			},
		}

		res, err := signedBuilder.Build(req, 4000, 10)
		if err != nil {
			t.Fatalf("Build failed: %v", err)
		}
		if !slices.Contains(res.Stats.StaleIgnored, "report:unverified_signature") {
			t.Fatalf("expected report:unverified_signature in StaleIgnored, got %v", res.Stats.StaleIgnored)
		}
	})

	t.Run("returns context_too_large when pinned exceeds budget", func(t *testing.T) {
		req := v1.ChatTurnRequest{
			Message: v1.IncomingMessage{Content: "Hi"},
			Pinned: v1.PinnedState{
				Resume: &v1.PinnedResume{VersionID: "v1", Text: strings.Repeat("word ", 2000)},
			},
		}

		_, err := b.Build(req, 500, 10)
		ae, ok := v1.IsAPIError(err)
		if !ok || ae.Code != v1.ErrCodeContextTooLarge {
			t.Fatalf("expected ErrCodeContextTooLarge, got %v", err)
		}
	})
}
