package verify

import (
	"context"
	"fmt"
	"regexp"
	"strconv"
	"strings"

	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
)

type Strictness string

const (
	StrictWarn  Strictness = "warn"
	StrictRetry Strictness = "retry"
	StrictBlock Strictness = "block"
)

type Input struct {
	Reply          string
	ResumeText     string
	Facts          []v1.FactInput
	VerifiedReport map[string]any
}

type CheckResult struct {
	Name   string
	Passed bool
	Reason string
}

// Check is a single deterministic grounding/safety check on model output.
type Check interface {
	Name() string
	Verify(ctx context.Context, in Input) CheckResult
}

// Pipeline runs configured Checks and aggregates them into v1.VerifyInfo.
type Pipeline struct {
	checks []Check
}

func NewPipeline(checks ...Check) *Pipeline {
	return &Pipeline{checks: checks}
}

func DefaultPipeline() *Pipeline {
	return NewPipeline(
		&QuoteMatchCheck{},
		&ScoreIntegrityCheck{},
		&InventedMetricCheck{},
	)
}

func (p *Pipeline) Run(ctx context.Context, in Input) (v1.VerifyInfo, []string) {
	info := v1.VerifyInfo{Passed: true}
	var failures []string

	for _, c := range p.checks {
		res := c.Verify(ctx, in)
		status := "pass"
		if !res.Passed {
			info.Passed = false
			status = "fail: " + res.Reason
			failures = append(failures, fmt.Sprintf("%s: %s", res.Name, res.Reason))
		}
		info.Checks = append(info.Checks, v1.CheckResult{
			Name:   res.Name,
			Result: status,
		})
	}
	return info, failures
}

var (
	quoteRegex  = regexp.MustCompile(`"([^"]{12,})"`)
	scoreRegex  = regexp.MustCompile(`(?i)\b(\d{1,3})\s*/\s*100\b`)
	pctRegex    = regexp.MustCompile(`\b(\d+(?:\.\d+)?%)`)
	spacesRegex = regexp.MustCompile(`\s+`)
)

func normalize(s string) string {
	return strings.ToLower(strings.TrimSpace(spacesRegex.ReplaceAllString(s, " ")))
}

func combinedSource(in Input) string {
	var b strings.Builder
	b.WriteString(in.ResumeText)
	for _, f := range in.Facts {
		b.WriteByte(' ')
		b.WriteString(f.Text)
	}
	return normalize(b.String())
}

// QuoteMatchCheck verifies any quoted resume snippets (>=12 chars) appear in the resume or facts.
type QuoteMatchCheck struct{}

func (c *QuoteMatchCheck) Name() string { return "quote_match" }

func (c *QuoteMatchCheck) Verify(_ context.Context, in Input) CheckResult {
	if strings.TrimSpace(in.ResumeText) == "" {
		return CheckResult{Name: c.Name(), Passed: true}
	}
	src := combinedSource(in)
	matches := quoteRegex.FindAllStringSubmatch(in.Reply, -1)
	for _, m := range matches {
		q := normalize(m[1])
		if !strings.Contains(src, q) {
			return CheckResult{
				Name:   c.Name(),
				Passed: false,
				Reason: fmt.Sprintf("quoted snippet %q not found in resume or confirmed facts", m[1]),
			}
		}
	}
	return CheckResult{Name: c.Name(), Passed: true}
}

// ScoreIntegrityCheck ensures any N/100 score mentioned in the reply matches the verified report's final_score.
type ScoreIntegrityCheck struct{}

func (c *ScoreIntegrityCheck) Name() string { return "score_integrity" }

func (c *ScoreIntegrityCheck) Verify(_ context.Context, in Input) CheckResult {
	if len(in.VerifiedReport) == 0 {
		return CheckResult{Name: c.Name(), Passed: true}
	}
	rawScore, ok := in.VerifiedReport["final_score"]
	if !ok {
		return CheckResult{Name: c.Name(), Passed: true}
	}

	var want int
	switch v := rawScore.(type) {
	case int:
		want = v
	case float64:
		want = int(v)
	default:
		return CheckResult{Name: c.Name(), Passed: true}
	}

	for _, m := range scoreRegex.FindAllStringSubmatch(in.Reply, -1) {
		got, err := strconv.Atoi(m[1])
		if err != nil {
			continue
		}
		if got != want {
			return CheckResult{
				Name:   c.Name(),
				Passed: false,
				Reason: fmt.Sprintf("reply stated score %d/100 but verified report score is %d/100", got, want),
			}
		}
	}
	return CheckResult{Name: c.Name(), Passed: true}
}

// InventedMetricCheck flags percentage metrics in replies that do not appear in the resume or confirmed facts.
type InventedMetricCheck struct{}

func (c *InventedMetricCheck) Name() string { return "invented_metric" }

func (c *InventedMetricCheck) Verify(_ context.Context, in Input) CheckResult {
	if strings.TrimSpace(in.ResumeText) == "" {
		return CheckResult{Name: c.Name(), Passed: true}
	}
	src := combinedSource(in)
	for _, m := range pctRegex.FindAllStringSubmatch(in.Reply, -1) {
		pct := strings.ToLower(m[1])
		if !strings.Contains(src, pct) {
			return CheckResult{
				Name:   c.Name(),
				Passed: false,
				Reason: fmt.Sprintf("metric %s not found in resume or confirmed facts", m[1]),
			}
		}
	}
	return CheckResult{Name: c.Name(), Passed: true}
}
