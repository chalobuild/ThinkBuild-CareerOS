package redaction

import (
	"regexp"

	"github.com/thinkbuild/ai-gateway/internal/tools"
)

// Policy redacts sensitive data according to tenant configuration.
type Policy interface {
	ID() string
	Redact(text string) string
}

var (
	urlRegex = regexp.MustCompile(`https?://\S+`)
	ssnRegex = regexp.MustCompile(`\b\d{3}-\d{2}-\d{4}\b`)
)

type StandardPolicy struct{}

func (p *StandardPolicy) ID() string              { return "standard" }
func (p *StandardPolicy) Redact(text string) string { return tools.RedactPII(text) }

type StrictPolicy struct{}

func (p *StrictPolicy) ID() string { return "strict" }
func (p *StrictPolicy) Redact(text string) string {
	out := tools.RedactPII(text)
	out = ssnRegex.ReplaceAllString(out, "[ID]")
	return urlRegex.ReplaceAllString(out, "[URL]")
}

type NonePolicy struct{}

func (p *NonePolicy) ID() string              { return "none" }
func (p *NonePolicy) Redact(text string) string { return text }

func GetPolicy(id string) Policy {
	switch id {
	case "strict":
		return &StrictPolicy{}
	case "none":
		return &NonePolicy{}
	default:
		return &StandardPolicy{}
	}
}
