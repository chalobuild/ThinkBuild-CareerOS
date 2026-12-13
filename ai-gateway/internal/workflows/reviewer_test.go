package workflows

import (
	"context"
	"errors"
	"io"
	"strings"
	"testing"

	"github.com/thinkbuild/ai-gateway/internal/gateway"
)

type fakeProvider struct {
	text       string
	err        error
	called     bool
	lastPrompt string
}

func (f *fakeProvider) Generate(ctx context.Context, req gateway.GenerateRequest) (gateway.GenerateResponse, error) {
	f.called = true
	f.lastPrompt = req.Prompt
	if f.err != nil {
		return gateway.GenerateResponse{}, f.err
	}
	return gateway.GenerateResponse{
		Text:      f.text,
		Model:     "fake-gemini",
		TokensIn:  100,
		TokensOut: 50,
	}, nil
}

type fakeFetcher struct {
	content string
	err     error
}

func (f *fakeFetcher) Fetch(_ context.Context, _ string) (io.ReadCloser, error) {
	if f.err != nil {
		return nil, f.err
	}
	return io.NopCloser(strings.NewReader(f.content)), nil
}

func TestLLMReviewResultValidate(t *testing.T) {
	tests := []struct {
		name    string
		input   LLMReviewResult
		wantErr bool
	}{
		{
			name: "valid result",
			input: LLMReviewResult{
				BulletQualityScore: 80,
				ClarityScore:       75,
				Summary:            "Strong internship bullets.",
			},
			wantErr: false,
		},
		{
			name: "score above 100",
			input: LLMReviewResult{
				BulletQualityScore: 105,
				ClarityScore:       75,
				Summary:            "Invalid score.",
			},
			wantErr: true,
		},
		{
			name: "missing summary",
			input: LLMReviewResult{
				BulletQualityScore: 70,
				ClarityScore:       70,
				Summary:            "   ",
			},
			wantErr: true,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.input.Validate()
			if (err != nil) != tc.wantErr {
				t.Fatalf("Validate() error = %v, wantErr = %v", err, tc.wantErr)
			}
		})
	}
}

func TestScoreResumeText(t *testing.T) {
	validJSON := `{"bullet_quality_score":82,"clarity_score":78,"strengths":["Quantified impact"],"improvements":["Add metrics"],"summary":"Solid student resume."}`
	fake := &fakeProvider{text: validJSON}

	got, _, err := ScoreResumeText(context.Background(), fake, "Built a Go service handling 1k req/s.")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if got.BulletQualityScore != 82 || got.Summary != "Solid student resume." {
		t.Fatalf("unexpected result: %+v", got)
	}

	failing := &fakeProvider{err: errors.New("boom")}
	if _, _, err := ScoreResumeText(context.Background(), failing, "some resume"); err == nil {
		t.Fatal("expected error from failing provider, got nil")
	}
}

func TestReviewerRun(t *testing.T) {
	resume := `
	Alice Student
	alice.secret@example.edu | 555-987-6543 | github.com/alice
	Education: B.Tech CS
	Experience: Built Go APIs.
	Projects: CareerOS AI Gateway.
	Skills: Go, PostgreSQL, Docker
	`
	validJSON := `{"bullet_quality_score":80,"clarity_score":80,"strengths":["Clear Go experience"],"improvements":["Quantify latency"],"summary":"Strong backend student resume."}`

	t.Run("end to end with PII redaction", func(t *testing.T) {
		provider := &fakeProvider{text: validJSON}
		fetcher := &fakeFetcher{content: resume}
		rv := NewReviewer(provider, fetcher)

		report, err := rv.Run(context.Background(), ReviewRequest{
			ResumeURI:      "sample_resume.txt",
			JobDescription: "Looking for Go and Docker experience.",
		})
		if err != nil {
			t.Fatalf("Run failed: %v", err)
		}
		if report.FinalScore <= 0 || report.FinalScore > 100 {
			t.Fatalf("unexpected final score: %d", report.FinalScore)
		}
		if strings.Contains(provider.lastPrompt, "alice.secret@example.edu") {
			t.Fatal("expected email to be redacted before calling LLM")
		}
		if report.Usage.TokensIn != 100 || report.Usage.TokensOut != 50 {
			t.Fatalf("unexpected usage: %+v", report.Usage)
		}
	})

	t.Run("skips LLM when parsing fails", func(t *testing.T) {
		provider := &fakeProvider{text: validJSON}
		fetcher := &fakeFetcher{content: "image bytes"}
		rv := NewReviewer(provider, fetcher)

		if _, err := rv.Run(context.Background(), ReviewRequest{ResumeURI: "bad.png"}); err == nil {
			t.Fatal("expected error for unsupported extension, got nil")
		}
		if provider.called {
			t.Fatal("LLM provider should not be called when parsing fails")
		}
	})
}
