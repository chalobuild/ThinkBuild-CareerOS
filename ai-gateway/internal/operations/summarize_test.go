package operations

import (
	"context"
	"testing"

	"github.com/thinkbuild/ai-gateway/internal/artifacts"
	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
)

func TestSummarizeAndExtract(t *testing.T) {
	signer, _ := artifacts.NewSigner("k1", map[string]string{"k1": "secret"})

	t.Run("summarize signs structured summary and tracks max seq", func(t *testing.T) {
		prov := &staticJSONProvider{
			jsonText: `{"decisions":["Target Go backend roles"],"confirmed_user_facts":["Graduating 2026"],"open_questions":[],"preferences":["Concise bullets"],"topics_covered":["ATS score"]}`,
		}
		svc := NewChatService(prov, nil, nil, nil).WithSigner(signer)

		resp, err := svc.Summarize(context.Background(), "careeros", SummarizeRequest{
			Messages: []v1.HistoryMessage{
				{Seq: 11, Role: "user", Content: "I am graduating in 2026"},
				{Seq: 12, Role: "assistant", Content: "Got it."},
			},
		})
		if err != nil {
			t.Fatalf("Summarize failed: %v", err)
		}
		if resp.CoversUpToSeq != 12 || !signer.Verify(resp.Summary, resp.Signature) {
			t.Fatalf("unexpected summarize response: %+v", resp)
		}
	})

	t.Run("extract returns title and candidate facts", func(t *testing.T) {
		prov := &staticJSONProvider{
			jsonText: `{"suggested_title":"Go Backend Resume Review","candidate_facts":[{"text":"Graduating in 2026","kind":"statement"}]}`,
		}
		svc := NewChatService(prov, nil, nil, nil)

		resp, err := svc.Extract(context.Background(), "careeros", ExtractRequest{
			Messages: []v1.HistoryMessage{
				{Seq: 1, Role: "user", Content: "Review my resume for Go backend roles, I graduate in 2026."},
			},
		})
		if err != nil {
			t.Fatalf("Extract failed: %v", err)
		}
		if resp.SuggestedTitle != "Go Backend Resume Review" || len(resp.CandidateFacts) != 1 {
			t.Fatalf("unexpected extract response: %+v", resp)
		}
	})
}
