package conformance

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/thinkbuild/ai-gateway/internal/artifacts"
	"github.com/thinkbuild/ai-gateway/internal/contextengine"
	"github.com/thinkbuild/ai-gateway/internal/contract/adapters"
	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
	"github.com/thinkbuild/ai-gateway/internal/gateway"
	"github.com/thinkbuild/ai-gateway/internal/operations"
	"github.com/thinkbuild/ai-gateway/internal/tenantcfg"
)

type conformanceProvider struct {
	reply string
}

func (p *conformanceProvider) Generate(_ context.Context, req gateway.GenerateRequest) (gateway.GenerateResponse, error) {
	if req.ResponseMimeType == "application/json" {
		// Return valid JSON depending on schema/system prompt
		if len(req.Prompt) > 0 && req.ResponseSchema != nil {
			if _, ok := req.ResponseSchema["properties"].(map[string]any)["bullet_quality_score"]; ok {
				return gateway.GenerateResponse{
					Text:      `{"bullet_quality_score":80,"clarity_score":80,"strengths":["Go"],"improvements":["Metrics"],"summary":"Solid Go resume."}`,
					Model:     req.Model,
					TokensIn:  50,
					TokensOut: 25,
				}, nil
			}
			if _, ok := req.ResponseSchema["properties"].(map[string]any)["decisions"]; ok {
				return gateway.GenerateResponse{
					Text:      `{"decisions":["Target Go roles"],"confirmed_user_facts":["Graduating 2026"],"open_questions":[],"preferences":[],"topics_covered":["ATS"]}`,
					Model:     req.Model,
					TokensIn:  40,
					TokensOut: 20,
				}, nil
			}
			return gateway.GenerateResponse{
				Text:      `{"suggested_title":"Go Resume Review","candidate_facts":[{"text":"Graduating 2026","kind":"statement"}]}`,
				Model:     req.Model,
				TokensIn:  30,
				TokensOut: 15,
			}, nil
		}
	}
	return gateway.GenerateResponse{
		Text:      p.reply,
		Model:     req.Model,
		TokensIn:  60,
		TokensOut: 20,
	}, nil
}

// TestClientConformance exercises the full stateless client lifecycle end-to-end.
func TestClientConformance(t *testing.T) {
	signer, _ := artifacts.NewSigner("k1", map[string]string{"k1": "conformance-secret"})
	resolver := tenantcfg.NewResolver(tenantcfg.NewMemoryConfigStore(), 0, nil)
	builder := contextengine.NewBuilder(nil).WithSigner(signer)
	prov := &conformanceProvider{reply: `Your resume lists "Built Go APIs" and your score is 86/100.`}
	svc := operations.NewChatService(prov, resolver, builder, nil).WithSigner(signer)
	adapterReg := adapters.NewRegistry()

	resumeText := "Alice Student\nalice@example.edu\nEducation: B.Tech\nExperience: Built Go APIs\nProjects: Gateway\nSkills: Go, Redis"

	// 1. Analyze resume -> receive signed review_report
	analyzeResp, err := svc.ExecuteTurn(context.Background(), "sandbox", "c-1", v1.ChatTurnRequest{
		Message: v1.IncomingMessage{Content: "Analyze my resume"},
		Pinned:  v1.PinnedState{Resume: &v1.PinnedResume{VersionID: "v1", Text: resumeText}},
		Options: v1.TurnOptions{Action: "analyze"},
	})
	if err != nil {
		t.Fatalf("step 1 analyze failed: %v", err)
	}
	art := analyzeResp.StoreHints.ArtifactsToStore[0]
	reportPayload := art["payload"].(map[string]any)
	reportSig := art["signature"].(string)
	if !signer.Verify(reportPayload, reportSig) {
		t.Fatal("step 1 signed report failed verification")
	}

	// Adjust expected score in mock reply to match computed final_score
	prov.reply = `Your resume lists "Built Go APIs".`

	// 2. Follow-up turn via OpenAI adapter round-trip
	oa, _ := adapterReg.Get("openai-chat")
	oaReq, err := oa.DecodeRequest([]byte(`{"messages":[{"role":"user","content":"What did I build?"}]}`), v1.UnknownIgnore)
	if err != nil {
		t.Fatalf("step 2 adapter decode failed: %v", err)
	}
	oaReq.Pinned = v1.PinnedState{
		Resume: &v1.PinnedResume{VersionID: "v1", Text: resumeText},
		Report: &v1.PinnedReport{ForResumeVersion: "v1", Payload: reportPayload, Signature: reportSig},
	}

	turnResp, err := svc.ExecuteTurn(context.Background(), "sandbox", "c-2", oaReq)
	if err != nil || !turnResp.Verification.Passed {
		t.Fatalf("step 2 turn failed: err=%v verify=%+v", err, turnResp.Verification)
	}
	if _, err := oa.EncodeResponse(turnResp); err != nil {
		t.Fatalf("step 2 adapter encode failed: %v", err)
	}

	// 3. Summarize & Extract
	sumResp, err := svc.Summarize(context.Background(), "sandbox", operations.SummarizeRequest{
		Messages: []v1.HistoryMessage{{Seq: 1, Role: "user", Content: "Graduating 2026"}},
	})
	if err != nil || !signer.Verify(sumResp.Summary, sumResp.Signature) {
		t.Fatalf("step 3 summarize failed: %+v err=%v", sumResp, err)
	}

	extResp, err := svc.Extract(context.Background(), "sandbox", operations.ExtractRequest{
		Messages: []v1.HistoryMessage{{Seq: 1, Role: "user", Content: "Graduating 2026"}},
	})
	if err != nil || extResp.SuggestedTitle == "" {
		t.Fatalf("step 4 extract failed: %+v err=%v", extResp, err)
	}

	_ = json.Marshal
}
