package operations

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/thinkbuild/ai-gateway/internal/artifacts"
	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
	"github.com/thinkbuild/ai-gateway/internal/gateway"
)

type fakeChatProvider struct {
	calls   int
	lastReq gateway.GenerateRequest
}

func (f *fakeChatProvider) Generate(_ context.Context, req gateway.GenerateRequest) (gateway.GenerateResponse, error) {
	f.calls++
	f.lastReq = req
	return gateway.GenerateResponse{
		Text:      "Your resume lists Go and Redis.",
		Model:     req.Model,
		TokensIn:  80,
		TokensOut: 12,
	}, nil
}

type memIdemp struct {
	data map[string][]byte
	err  error
}

func (m *memIdemp) Get(_ context.Context, k string) ([]byte, bool, error) {
	if m.err != nil {
		return nil, false, m.err
	}
	v, ok := m.data[k]
	return v, ok, nil
}

func (m *memIdemp) Set(_ context.Context, k string, v []byte, _ time.Duration) error {
	if m.err != nil {
		return m.err
	}
	m.data[k] = v
	return nil
}

func TestChatServiceIdempotencyAndFailOpen(t *testing.T) {
	t.Run("deduplicates repeated idempotency key", func(t *testing.T) {
		prov := &fakeChatProvider{}
		idemp := &memIdemp{data: make(map[string][]byte)}
		svc := NewChatService(prov, nil, nil, idemp)

		req := v1.ChatTurnRequest{Message: v1.IncomingMessage{Content: "Summarize my skills"}}

		r1, err := svc.ExecuteTurn(context.Background(), "careeros", "key-1", req)
		if err != nil {
			t.Fatalf("first turn failed: %v", err)
		}
		if !prov.lastReq.SkipCache || prov.lastReq.TenantID != "careeros" {
			t.Fatalf("expected SkipCache=true and TenantID=careeros, got %+v", prov.lastReq)
		}

		r2, err := svc.ExecuteTurn(context.Background(), "careeros", "key-1", req)
		if err != nil {
			t.Fatalf("second turn failed: %v", err)
		}
		if prov.calls != 1 || r1.Reply.ID != r2.Reply.ID {
			t.Fatalf("expected idempotent replay without second LLM call; calls=%d", prov.calls)
		}
	})

	t.Run("fails open when redis idempotency errors", func(t *testing.T) {
		prov := &fakeChatProvider{}
		idemp := &memIdemp{err: errors.New("redis down")}
		svc := NewChatService(prov, nil, nil, idemp)

		resp, err := svc.ExecuteTurn(context.Background(), "careeros", "key-2", v1.ChatTurnRequest{
			Message: v1.IncomingMessage{Content: "Hello"},
		})
		if err != nil {
			t.Fatalf("expected fail-open success, got %v", err)
		}
		if !slices.Contains(resp.Meta.Degraded, "redis_unavailable") {
			t.Fatalf("expected redis_unavailable in degraded, got %v", resp.Meta.Degraded)
		}
	})

	t.Run("action=analyze signs review_report into store_hints", func(t *testing.T) {
		signer, _ := artifacts.NewSigner("k1", map[string]string{"k1": "test-secret"})
		prov := &fakeChatProvider{}
		// Return valid structured JSON for ScoreResumeTextWithJD
		analyzeProv := &struct{ fakeChatProvider }{}
		_ = analyzeProv
		jsonProv := &staticJSONProvider{jsonText: `{"bullet_quality_score":80,"clarity_score":80,"strengths":["Go"],"improvements":["Metrics"],"summary":"Strong Go resume."}`}
		svc := NewChatService(jsonProv, nil, nil, nil).WithSigner(signer)

		resp, err := svc.ExecuteTurn(context.Background(), "careeros", "", v1.ChatTurnRequest{
			Message: v1.IncomingMessage{Content: "Analyze my resume"},
			Pinned: v1.PinnedState{
				Resume: &v1.PinnedResume{VersionID: "v2", Text: "Alice\nalice@example.edu\nEducation: B.Tech\nExperience: Go\nProjects: GW\nSkills: Go"},
			},
			Options: v1.TurnOptions{Action: "analyze"},
		})
		if err != nil {
			t.Fatalf("analyze failed: %v", err)
		}
		if len(resp.StoreHints.ArtifactsToStore) != 1 {
			t.Fatalf("expected 1 artifact in StoreHints, got %d", len(resp.StoreHints.ArtifactsToStore))
		}
		art := resp.StoreHints.ArtifactsToStore[0]
		sig, _ := art["signature"].(string)
		if !signer.Verify(art["payload"], sig) {
			t.Fatalf("expected valid artifact signature, got %q", sig)
		}
		_ = prov
	})
}

type staticJSONProvider struct {
	jsonText string
}

func (s *staticJSONProvider) Generate(_ context.Context, _ gateway.GenerateRequest) (gateway.GenerateResponse, error) {
	return gateway.GenerateResponse{Text: s.jsonText, Model: "gemini-3.8-flash", TokensIn: 40, TokensOut: 20}, nil
}
