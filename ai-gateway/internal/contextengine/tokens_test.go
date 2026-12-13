package contextengine

import (
	"testing"

	"github.com/thinkbuild/ai-gateway/internal/gateway"
)

func TestApproxTokenCounter(t *testing.T) {
	tc := NewApproxTokenCounter()

	if got := tc.Count(""); got != 0 {
		t.Fatalf("expected 0 tokens for empty string, got %d", got)
	}
	if got := tc.Count("abcd"); got != 1 {
		t.Fatalf("expected 1 token for 4 chars, got %d", got)
	}
	if got := tc.Count("abcde"); got != 2 {
		t.Fatalf("expected 2 tokens for 5 chars, got %d", got)
	}

	msgs := []gateway.Message{
		{Role: "user", Text: "hello"},     // 4 + 2 = 6
		{Role: "assistant", Text: "world"}, // 4 + 2 = 6
	}
	if got := tc.CountMessages(msgs); got != 12 {
		t.Fatalf("expected 12 tokens for messages, got %d", got)
	}
}
