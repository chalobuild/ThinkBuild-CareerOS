package verify

import (
	"context"
	"testing"

	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
)

func TestVerificationPipeline(t *testing.T) {
	pipe := DefaultPipeline()
	resume := "Built REST APIs in Go serving 1,200 requests per minute and reduced latency by 35%."
	report := map[string]any{"final_score": 78}

	t.Run("passes grounded reply", func(t *testing.T) {
		info, failures := pipe.Run(context.Background(), Input{
			Reply:          `Your score is 78/100. Your bullet "Built REST APIs in Go serving 1,200 requests per minute" shows 35% latency reduction.`,
			ResumeText:     resume,
			VerifiedReport: report,
		})
		if !info.Passed || len(failures) != 0 {
			t.Fatalf("expected pass, got info=%+v failures=%v", info, failures)
		}
	})

	t.Run("catches hallucinated quote", func(t *testing.T) {
		info, _ := pipe.Run(context.Background(), Input{
			Reply:      `You wrote "Led a team of 20 engineers at Google" which is impressive.`,
			ResumeText: resume,
		})
		if info.Passed {
			t.Fatal("expected QuoteMatchCheck to fail on hallucinated quote")
		}
	})

	t.Run("catches wrong score", func(t *testing.T) {
		info, _ := pipe.Run(context.Background(), Input{
			Reply:          `Your verified score is 95/100!`,
			ResumeText:     resume,
			VerifiedReport: report,
		})
		if info.Passed {
			t.Fatal("expected ScoreIntegrityCheck to fail when 95/100 != 78/100")
		}
	})

	t.Run("catches invented percentage metric", func(t *testing.T) {
		info, _ := pipe.Run(context.Background(), Input{
			Reply:      `Consider highlighting how you improved throughput by 80%.`,
			ResumeText: resume,
			Facts:      []v1.FactInput{{Text: "worked on Go APIs", Kind: "statement"}},
		})
		if info.Passed {
			t.Fatal("expected InventedMetricCheck to fail on 80%")
		}
	})
}
