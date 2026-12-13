package tools

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestResumeAnalyzerTool(t *testing.T) {
	dir := t.TempDir()
	sample := "Alice\nalice@example.edu\nEducation: B.Tech\nExperience: Go Intern\nProjects: Gateway\nSkills: Go, Redis"
	if err := os.WriteFile(filepath.Join(dir, "resume.txt"), []byte(sample), 0o600); err != nil {
		t.Fatalf("write temp resume: %v", err)
	}

	reg := NewToolRegistry()
	tool := NewResumeAnalyzerTool(NewLocalFetcher(dir))
	if err := reg.Register(tool); err != nil {
		t.Fatalf("register tool: %v", err)
	}

	gotTool, ok := reg.Get("analyze_resume")
	if !ok {
		t.Fatal("expected analyze_resume in registry")
	}

	args := json.RawMessage(`{"resume_uri":"resume.txt","job_description":"Go and Kubernetes"}`)
	res, err := gotTool.Call(context.Background(), args)
	if err != nil {
		t.Fatalf("Call failed: %v", err)
	}

	out := res.(ResumeAnalyzerOutput)
	if strings.Contains(out.RedactedText, "alice@example.edu") {
		t.Fatalf("expected PII to be redacted, got %q", out.RedactedText)
	}
	if out.ATSReport.Score == 0 || len(out.ATSReport.MissingKeywords) == 0 {
		t.Fatalf("unexpected ATS report: %+v", out.ATSReport)
	}
}
