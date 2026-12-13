package operations

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
	"github.com/thinkbuild/ai-gateway/internal/gateway"
	"github.com/thinkbuild/ai-gateway/internal/tools"
)

type SummarizeRequest struct {
	PreviousSummary   *v1.SummaryInput    `json:"previous_summary,omitempty"`
	Messages          []v1.HistoryMessage `json:"messages"`
	RegenerateFromRaw bool                `json:"regenerate_from_raw,omitempty"`
}

type StructuredSummary struct {
	Decisions          []string `json:"decisions"`
	ConfirmedUserFacts []string `json:"confirmed_user_facts"`
	OpenQuestions      []string `json:"open_questions"`
	Preferences        []string `json:"preferences"`
	TopicsCovered      []string `json:"topics_covered"`
}

type SummarizeResponse struct {
	CoversUpToSeq int               `json:"covers_up_to_seq"`
	Summary       StructuredSummary `json:"summary"`
	Signature     string            `json:"signature,omitempty"`
	Usage         v1.UsageInfo      `json:"usage"`
}

type ExtractRequest struct {
	Messages []v1.HistoryMessage `json:"messages"`
}

type ExtractResponse struct {
	SuggestedTitle string         `json:"suggested_title"`
	CandidateFacts []v1.FactInput `json:"candidate_facts"`
	Usage          v1.UsageInfo   `json:"usage"`
}

var summarySchema = map[string]any{
	"type": "OBJECT",
	"properties": map[string]any{
		"decisions":            map[string]any{"type": "ARRAY", "items": map[string]any{"type": "STRING"}},
		"confirmed_user_facts": map[string]any{"type": "ARRAY", "items": map[string]any{"type": "STRING"}},
		"open_questions":       map[string]any{"type": "ARRAY", "items": map[string]any{"type": "STRING"}},
		"preferences":          map[string]any{"type": "ARRAY", "items": map[string]any{"type": "STRING"}},
		"topics_covered":       map[string]any{"type": "ARRAY", "items": map[string]any{"type": "STRING"}},
	},
	"required": []string{"decisions", "confirmed_user_facts", "open_questions", "preferences", "topics_covered"},
}

var extractSchema = map[string]any{
	"type": "OBJECT",
	"properties": map[string]any{
		"suggested_title": map[string]any{"type": "STRING"},
		"candidate_facts": map[string]any{
			"type": "ARRAY",
			"items": map[string]any{
				"type": "OBJECT",
				"properties": map[string]any{
					"text": map[string]any{"type": "STRING"},
					"kind": map[string]any{"type": "STRING"},
				},
				"required": []string{"text", "kind"},
			},
		},
	},
	"required": []string{"suggested_title", "candidate_facts"},
}

// Summarize produces a signed structured summary using the tenant's cheap SummaryModel.
func (s *ChatService) Summarize(ctx context.Context, tenantID string, req SummarizeRequest) (SummarizeResponse, error) {
	if len(req.Messages) == 0 {
		return SummarizeResponse{}, &v1.APIError{Code: v1.ErrCodeInvalidRequest, Message: "messages must not be empty"}
	}

	resolved, err := s.resolver.ResolveForTenant(ctx, tenantID, nil)
	if err != nil {
		return SummarizeResponse{}, err
	}
	if !resolved.Config.Features["summarize"] {
		return SummarizeResponse{}, &v1.APIError{Code: v1.ErrCodeInvalidRequest, Message: "summarization disabled for tenant"}
	}

	maxSeq := 0
	var lines []string
	for _, m := range req.Messages {
		if m.Seq > maxSeq {
			maxSeq = m.Seq
		}
		lines = append(lines, fmt.Sprintf("[%d] %s: %s", m.Seq, m.Role, tools.RedactPII(m.Content)))
	}

	var prompt strings.Builder
	if !req.RegenerateFromRaw && req.PreviousSummary != nil && len(req.PreviousSummary.Data) > 0 {
		prevRaw, _ := json.Marshal(req.PreviousSummary.Data)
		fmt.Fprintf(&prompt, "Previous summary (up to seq %d):\n%s\n\n", req.PreviousSummary.CoversUpToSeq, string(prevRaw))
	}
	fmt.Fprintf(&prompt, "Messages:\n%s", strings.Join(lines, "\n"))

	genResp, err := s.provider.Generate(ctx, gateway.GenerateRequest{
		Model:            resolved.Config.SummaryModel,
		SystemPrompt:     "Summarize ONLY user statements, decisions, preferences, and open questions into JSON. Never invent facts or include assistant guesses.",
		Prompt:           prompt.String(),
		Temperature:      0.1,
		MaxTokens:        1024,
		ResponseMimeType: "application/json",
		ResponseSchema:   summarySchema,
		TenantID:         tenantID,
		SkipCache:        true,
	})
	if err != nil {
		return SummarizeResponse{}, err
	}

	var parsed StructuredSummary
	if err := json.Unmarshal([]byte(genResp.Text), &parsed); err != nil {
		return SummarizeResponse{}, fmt.Errorf("unmarshal summary json: %w", err)
	}

	sig := ""
	if s.signer != nil {
		sig, _ = s.signer.Sign(parsed)
	}

	return SummarizeResponse{
		CoversUpToSeq: maxSeq,
		Summary:       parsed,
		Signature:     sig,
		Usage:         v1.UsageInfo{Model: genResp.Model, TokensIn: genResp.TokensIn, TokensOut: genResp.TokensOut},
	}, nil
}

// Extract derives a concise session title and candidate user facts from recent messages.
func (s *ChatService) Extract(ctx context.Context, tenantID string, req ExtractRequest) (ExtractResponse, error) {
	if len(req.Messages) == 0 {
		return ExtractResponse{}, &v1.APIError{Code: v1.ErrCodeInvalidRequest, Message: "messages must not be empty"}
	}

	resolved, err := s.resolver.ResolveForTenant(ctx, tenantID, nil)
	if err != nil {
		return ExtractResponse{}, err
	}

	var lines []string
	for _, m := range req.Messages {
		lines = append(lines, fmt.Sprintf("%s: %s", m.Role, tools.RedactPII(m.Content)))
	}

	genResp, err := s.provider.Generate(ctx, gateway.GenerateRequest{
		Model:            resolved.Config.SummaryModel,
		SystemPrompt:     "Extract a short 3-6 word conversation title and any explicit user-stated facts or corrections (kind: statement or correction).",
		Prompt:           strings.Join(lines, "\n"),
		Temperature:      0.1,
		MaxTokens:        512,
		ResponseMimeType: "application/json",
		ResponseSchema:   extractSchema,
		TenantID:         tenantID,
		SkipCache:        true,
	})
	if err != nil {
		return ExtractResponse{}, err
	}

	var parsed struct {
		SuggestedTitle string         `json:"suggested_title"`
		CandidateFacts []v1.FactInput `json:"candidate_facts"`
	}
	if err := json.Unmarshal([]byte(genResp.Text), &parsed); err != nil {
		return ExtractResponse{}, fmt.Errorf("unmarshal extract json: %w", err)
	}

	return ExtractResponse{
		SuggestedTitle: parsed.SuggestedTitle,
		CandidateFacts: parsed.CandidateFacts,
		Usage:          v1.UsageInfo{Model: genResp.Model, TokensIn: genResp.TokensIn, TokensOut: genResp.TokensOut},
	}, nil
}
