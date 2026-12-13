package tools

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
)

// Tool is the contract for any function an AI model can invoke via tool calling.
type Tool interface {
	Name() string
	Description() string
	ParametersSchema() map[string]any
	Call(ctx context.Context, args json.RawMessage) (any, error)
}

// ToolRegistry holds AI-callable tools keyed by name.
type ToolRegistry struct {
	tools map[string]Tool
}

func NewToolRegistry() *ToolRegistry {
	return &ToolRegistry{tools: make(map[string]Tool)}
}

func (r *ToolRegistry) Register(t Tool) error {
	if t == nil || t.Name() == "" {
		return errors.New("tool and tool name are required")
	}
	if _, exists := r.tools[t.Name()]; exists {
		return fmt.Errorf("tool %q already registered", t.Name())
	}
	r.tools[t.Name()] = t
	return nil
}

func (r *ToolRegistry) Get(name string) (Tool, bool) {
	t, ok := r.tools[name]
	return t, ok
}

// GeminiFunctionDeclarations converts registered tools into Gemini's tool-calling schema format.
func (r *ToolRegistry) GeminiFunctionDeclarations() []map[string]any {
	decls := make([]map[string]any, 0, len(r.tools))
	for _, t := range r.tools {
		decls = append(decls, map[string]any{
			"name":        t.Name(),
			"description": t.Description(),
			"parameters":  t.ParametersSchema(),
		})
	}
	return decls
}

// ResumeAnalyzerInput defines the JSON arguments the AI passes to the tool.
type ResumeAnalyzerInput struct {
	ResumeURI      string `json:"resume_uri"`
	JobDescription string `json:"job_description,omitempty"`
}

// ResumeAnalyzerOutput is returned to the AI so it has both ATS metrics and PII-safe text.
type ResumeAnalyzerOutput struct {
	ATSReport    ATSCheckReport `json:"ats_report"`
	RedactedText string         `json:"redacted_text"`
}

// ResumeAnalyzerTool fetches, parses, checks, and redacts a resume for an AI agent.
type ResumeAnalyzerTool struct {
	fetcher FileFetcher
}

func NewResumeAnalyzerTool(fetcher FileFetcher) *ResumeAnalyzerTool {
	return &ResumeAnalyzerTool{fetcher: fetcher}
}

func (t *ResumeAnalyzerTool) Name() string {
	return "analyze_resume"
}

func (t *ResumeAnalyzerTool) Description() string {
	return "Fetches a resume from gs://, http(s)://, or local dataset/, extracts text, runs deterministic ATS checks, and returns PII-redacted text plus ATS diagnostics."
}

func (t *ResumeAnalyzerTool) ParametersSchema() map[string]any {
	return map[string]any{
		"type": "OBJECT",
		"properties": map[string]any{
			"resume_uri": map[string]any{
				"type":        "STRING",
				"description": "URI or filename of the resume (e.g. gs://bucket/resume.pdf or sample_resume.txt)",
			},
			"job_description": map[string]any{
				"type":        "STRING",
				"description": "Optional target job description for keyword matching",
			},
		},
		"required": []string{"resume_uri"},
	}
}

func (t *ResumeAnalyzerTool) Call(ctx context.Context, rawArgs json.RawMessage) (any, error) {
	var in ResumeAnalyzerInput
	if err := json.Unmarshal(rawArgs, &in); err != nil {
		return nil, fmt.Errorf("invalid analyze_resume arguments: %w", err)
	}
	if strings.TrimSpace(in.ResumeURI) == "" {
		return nil, errors.New("resume_uri is required")
	}

	rc, err := t.fetcher.Fetch(ctx, in.ResumeURI)
	if err != nil {
		return nil, fmt.Errorf("fetch resume: %w", err)
	}
	defer rc.Close()

	text, err := ExtractText(in.ResumeURI, rc)
	if err != nil {
		return nil, fmt.Errorf("extract resume text: %w", err)
	}

	return ResumeAnalyzerOutput{
		ATSReport:    RunATSChecks(text, in.JobDescription),
		RedactedText: RedactPII(text),
	}, nil
}
