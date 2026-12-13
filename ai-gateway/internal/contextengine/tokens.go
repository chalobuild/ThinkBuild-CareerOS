package contextengine

import "github.com/thinkbuild/ai-gateway/internal/gateway"

// TokenCounter estimates token counts for context budgeting.
type TokenCounter interface {
	Count(text string) int
	CountMessages(msgs []gateway.Message) int
}

// ApproxTokenCounter uses ~4 chars/token plus a small per-message framing overhead.
type ApproxTokenCounter struct {
	CharsPerToken    int
	PerMessageTokens int
}

// NewApproxTokenCounter returns a calibrated approximate token counter.
func NewApproxTokenCounter() *ApproxTokenCounter {
	return &ApproxTokenCounter{
		CharsPerToken:    4,
		PerMessageTokens: 4,
	}
}

func (c *ApproxTokenCounter) Count(text string) int {
	if text == "" {
		return 0
	}
	div := c.CharsPerToken
	if div <= 0 {
		div = 4
	}
	return (len(text) + div - 1) / div
}

func (c *ApproxTokenCounter) CountMessages(msgs []gateway.Message) int {
	total := 0
	for _, m := range msgs {
		total += c.PerMessageTokens + c.Count(m.Text)
	}
	return total
}
