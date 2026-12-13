package tools

import (
	"slices"
	"strings"
	"testing"
)

func TestRedactPII(t *testing.T) {
	input := "Contact Alice at alice.student@example.edu or +1 555-123-4567."
	got := RedactPII(input)

	if strings.Contains(got, "alice.student@example.edu") {
		t.Fatalf("email was not redacted: %q", got)
	}
	if strings.Contains(got, "555-123-4567") {
		t.Fatalf("phone was not redacted: %q", got)
	}
	if !strings.Contains(got, "[EMAIL]") || !strings.Contains(got, "[PHONE]") {
		t.Fatalf("expected [EMAIL] and [PHONE] placeholders, got %q", got)
	}
}

func TestRunATSChecks(t *testing.T) {
	sample := `
	Alice Student
	alice@example.edu | 555-234-5678 | github.com/alice
	Education: B.Tech CS
	Experience: Backend Intern building Go and PostgreSQL services.
	Projects: AI Gateway using Redis and Docker.
	Skills: Go, PostgreSQL, Redis, Docker
	`

	tests := []struct {
		name           string
		resume         string
		jd             string
		wantJDProvided bool
		wantMatched    string
		wantMissing    string
	}{
		{
			name:           "without job description",
			resume:         sample,
			jd:             "",
			wantJDProvided: false,
		},
		{
			name:           "with job description",
			resume:         sample,
			jd:             "Looking for Go, PostgreSQL, and Kubernetes experience.",
			wantJDProvided: true,
			wantMatched:    "postgresql",
			wantMissing:    "kubernetes",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			report := RunATSChecks(tc.resume, tc.jd)

			if !report.HasEmail || !report.HasPhone || !report.HasProfileLink {
				t.Fatalf("expected contact info to be detected: %+v", report)
			}
			if len(report.SectionsFound) != 4 {
				t.Fatalf("expected 4 sections found, got %v", report.SectionsFound)
			}
			if (report.KeywordMatchPct != nil) != tc.wantJDProvided {
				t.Fatalf("KeywordMatchPct = %v, wantJDProvided = %v", report.KeywordMatchPct, tc.wantJDProvided)
			}
			if tc.wantJDProvided {
				if !slices.Contains(report.MatchedKeywords, tc.wantMatched) {
					t.Fatalf("expected %q in MatchedKeywords %v", tc.wantMatched, report.MatchedKeywords)
				}
				if !slices.Contains(report.MissingKeywords, tc.wantMissing) {
					t.Fatalf("expected %q in MissingKeywords %v", tc.wantMissing, report.MissingKeywords)
				}
			}
		})
	}
}

func BenchmarkRunATSChecks(b *testing.B) {
	sample := `Alice Student alice@example.edu 555-234-5678 github.com/alice
	Education: B.Tech CS. Experience: Backend Intern in Go and PostgreSQL.
	Projects: AI Gateway with Redis and Docker. Skills: Go, PostgreSQL, Redis, Docker.`
	jd := "Looking for Go, PostgreSQL, Redis, Docker, and Kubernetes experience."

	for i := 0; i < b.N; i++ {
		_ = RunATSChecks(sample, jd)
	}
}
