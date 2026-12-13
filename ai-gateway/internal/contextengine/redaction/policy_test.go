package redaction

import (
	"strings"
	"testing"
)

func TestRedactionPolicies(t *testing.T) {
	text := "Alice alice@example.edu 555-123-4567 https://github.com/alice 123-45-6789"

	std := GetPolicy("standard").Redact(text)
	if strings.Contains(std, "alice@example.edu") || !strings.Contains(std, "https://github.com/alice") {
		t.Fatalf("unexpected standard redaction: %q", std)
	}

	strict := GetPolicy("strict").Redact(text)
	if strings.Contains(strict, "https://github.com/alice") || strings.Contains(strict, "123-45-6789") {
		t.Fatalf("unexpected strict redaction: %q", strict)
	}
}
