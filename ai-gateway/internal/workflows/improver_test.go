package workflows

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/thinkbuild/ai-gateway/internal/gateway"
)

type sequencedProvider struct {
	responses []string
	idx       int
}

func (s *sequencedProvider) Generate(_ context.Context, _ gateway.GenerateRequest) (gateway.GenerateResponse, error) {
	if s.idx >= len(s.responses) {
		return gateway.GenerateResponse{}, nil
	}
	txt := s.responses[s.idx]
	s.idx++
	return gateway.GenerateResponse{
		Text:      txt,
		Model:     "fake-gemini",
		TokensIn:  50,
		TokensOut: 40,
	}, nil
}

func TestRegistry(t *testing.T) {
	reg := NewRegistry()

	wf := NewTypedWorkflow("echo", func(_ context.Context, in map[string]string) (map[string]string, error) {
		return in, nil
	})

	if err := reg.Register(wf); err != nil {
		t.Fatalf("Register failed: %v", err)
	}
	if err := reg.Register(wf); err == nil {
		t.Fatal("expected duplicate registration error, got nil")
	}

	got, ok := reg.Get("echo")
	if !ok {
		t.Fatal("expected echo workflow to be found")
	}

	out, err := got.Execute(context.Background(), json.RawMessage(`{"hello":"world"}`))
	if err != nil {
		t.Fatalf("Execute failed: %v", err)
	}
	m := out.(map[string]string)
	if m["hello"] != "world" {
		t.Fatalf("unexpected output: %+v", m)
	}
}

func TestImproverRun(t *testing.T) {
	resume := `
	Alice Student
	alice@example.edu | github.com/alice
	Education: B.Tech CS
	Experience: Built REST APIs in Go.
	Projects: AI Gateway
	Skills: Go, Redis
	`
	reviewJSON := `{"bullet_quality_score":72,"clarity_score":78,"strengths":["Clean Go skills"],"improvements":["Add metrics to API bullet"],"summary":"Good baseline."}`
	improveJSON := `{"suggestions":[{"category":"metrics","issue":"Missing scale numbers","action":"Add requests/sec or latency improvement"}],"rewritten_bullets":[{"original":"Built REST APIs in Go.","improved":"Engineered REST APIs in Go serving [add metric: req/min] with [add metric: % uptime].","reason":"Stronger action verb and metric placeholder","needs_metric":true}]}`

	provider := &sequencedProvider{responses: []string{reviewJSON, improveJSON}}
	fetcher := &fakeFetcher{content: resume}
	reviewer := NewReviewer(provider, fetcher)
	improver := NewImprover(provider, fetcher, reviewer)

	report, err := improver.Run(context.Background(), ImproveRequest{
		ResumeURI:      "sample_resume.txt",
		JobDescription: "Go backend developer",
	})
	if err != nil {
		t.Fatalf("Improver.Run failed: %v", err)
	}
	if report.OriginalScore == 0 || len(report.Suggestions) != 1 || len(report.RewrittenBullets) != 1 {
		t.Fatalf("unexpected report: %+v", report)
	}
	// Tokens should sum both Reviewer + Improver LLM calls (50+50=100, 40+40=80).
	if report.Usage.TokensIn != 100 || report.Usage.TokensOut != 80 {
		t.Fatalf("expected combined token usage 100/80, got %+v", report.Usage)
	}
}
