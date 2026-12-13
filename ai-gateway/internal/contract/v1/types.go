package v1

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
)

const ContractVersion = "1.0"

const (
	ErrCodeInvalidRequest  = "invalid_request"
	ErrCodeUnknownField    = "unknown_field"
	ErrCodePayloadTooLarge = "payload_too_large"
	ErrCodeContextTooLarge = "context_too_large"
	ErrCodeInvalidRole     = "invalid_role"
)

type APIError struct {
	Code    string         `json:"code"`
	Message string         `json:"message"`
	Details map[string]any `json:"details,omitempty"`
}

func (e *APIError) Error() string {
	return fmt.Sprintf("%s %s", e.Code, e.Message)
}

type UnknownFieldPolicy string

const (
	UnknownIgnore UnknownFieldPolicy = "ignore"
	UnknwonWarn   UnknownFieldPolicy = "warn"
	UnknownReject UnknownFieldPolicy = "reject"
)

type ValidationLimits struct {
	MaxMessageChars    int
	MaxHistoryMessages int
	MaxResumeChars     int
}

type ChatTurnRequest struct {
	SessionTag string          `json:"session_tag,omitempty"`
	UserTag    string          `json:"user_tag,omitempty"`
	Message    IncomingMessage `json:"message"`
	History    HistoryInput    `json:"history,omitempty"`
	Pinned     PinnedState     `json:"pinned,omitempty"`
	Facts      []FactInput     `json:"facts,omitempty"`
	Options    TurnOptions     `json:options,omitempty"`
}

type IncomingMessage struct {
	Content         string `json:"content"`
	ClientMessageID string `json:"client_message_id,omitempty"`
}

type HistoryInput struct {
	Source   string           `json:"source,omitempty"`
	Messages []HistoryMessage `json:"messages,omitempty"`
	Summary  *SummaryInput    `json:"summary,omitempty"`
}

type HistoryMessage struct {
	Seq     int    `json:"seq"`
	Role    string `json:"role"`
	Content string `json:"content"`
	ID      string `json:"id,omitempty"`
}

type SummaryInput struct {
	CoversUpToSeq int            `json:"covers_up_to_seq"`
	Data          map[string]any `json:"data"`
	Signature     string         `json:"signature,omitempty"`
}

type PinnedState struct {
	Resume         *PinnedResume `json:"resume,omitempty"`
	Report         *PinnedReport `json:"report,omitempty"`
	JobDescription *PinnedJD     `json:"job_description,omitempty"`
}

type PinnedResume struct {
	VersionID string `json:"version_id"`
	Text      string `json:"text,omitempty"`
	Hash      string `json:"hash,omitempty"`
}

type PinnedReport struct {
	ForResumeVersion string         `json:"for_resume_version"`
	Payload          map[string]any `json:"payload"`
	Signature        string         `json:"signature,omitempty"`
}

type PinnedJD struct {
	Text string `json:"text"`
}

type FactInput struct {
	ID   string `json:"id,omitempty"`
	Text string `json:"text"`
	Kind string `json:"kind"` // statement | correction
}

type TurnOptions struct {
	Stream    bool           `json:"stream,omitempty"`
	Action    string         `json:"action,omitempty"` // chat | analyze | improve
	Overrides map[string]any `json:"overrides,omitempty"`
}

type ChatTurnResponse struct {
	Reply        ReplyPayload `json:"reply"`
	Usage        UsageInfo    `json:"usage"`
	Verification VerifyInfo   `json:"verification"`
	ContextStats ContextStats `json:"context_stats"`
	StoreHints   StoreHints   `json:"store_hints"`
	Meta         ResponseMeta `json:"meta"`
}

type ReplyPayload struct {
	Content string `json:"content"`
	ID      string `json:"id,omitempty"`
}

type UsageInfo struct {
	Model     string  `json:"model"`
	TokensIn  int     `json:"tokens_in"`
	TokensOut int     `json:"tokens_out"`
	Cost      float64 `json:"cost"`
}

type VerifyInfo struct {
	Passed bool          `json:"passed"`
	Checks []CheckResult `json:"checks,omitempty"`
}

type CheckResult struct {
	Name   string `json:"name"`
	Result string `json:"result"`
}

type ContextStats struct {
	Included     map[string]int `json:"included"`
	Trimmed      map[string]int `json:"trimmed,omitempty"`
	StaleIgnored []string       `json:"stale_ignored,omitempty"`
	BudgetTokens int            `json:"budget_tokens"`
	UsedTokens   int            `json:"used_tokens"`
}

type StoreHints struct {
	SummaryRecommended bool             `json:"summary_recommended"`
	NewSummary         any              `json:"new_summary"`
	SuggestedTitle     *string          `json:"suggested_title"`
	CandidateFacts     []FactInput      `json:"candidate_facts"`
	ArtifactsToStore   []map[string]any `json:"artifacts_to_store"`
}

type ResponseMeta struct {
	RequestID       string   `json:"request_id"`
	ConfigVersion   int      `json:"config_version"`
	ContractVersion string   `json:"contract_version"`
	Degraded        []string `json:"degraded"`
}

type CapabilitiesResponse struct {
	TenantID         string   `json:"tenant_id"`
	ContractVersions []string `json:"contract_versions"`
	Adapters         []string `json:"adapters"`
	Operations       []string `json:"operations"`
	DeliveryModes    []string `json:"delivery_modes"`
	MaxContextTokens int      `json:"max_context_tokens"`
	MaxMessageChars  int      `json:"max_message_chars"`
	ConfigVersion    int      `json:"config_version"`
}

func DecodeStrict(raw []byte, dst any, policy UnknownFieldPolicy) error {
	dec := json.NewDecoder(bytes.NewReader(raw))
	if policy == UnknownReject {
		dec.DisallowUnknownFields()
	}
	if err := dec.Decode(dst); err != nil {
		if strings.Contains(err.Error(), "unknown field") {
			return &APIError{Code: ErrCodeUnknownField, Message: err.Error()}
		}
		return &APIError{Code: ErrCodeInvalidRequest, Message: err.Error()}
	}
	return nil
}

// Validate enforces trust boundaries (roles) and size caps on ChatTurnRequest.
func (r *ChatTurnRequest) Validate(limits ValidationLimits) error {
	if strings.TrimSpace(r.Message.Content) == "" {
		return &APIError{Code: ErrCodeInvalidRequest, Message: "message.content is required"}
	}
	if limits.MaxMessageChars > 0 && len(r.Message.Content) > limits.MaxMessageChars {
		return &APIError{
			Code:    ErrCodePayloadTooLarge,
			Message: fmt.Sprintf("message.content exceeds %d chars", limits.MaxMessageChars),
		}
	}
	if limits.MaxHistoryMessages > 0 && len(r.History.Messages) > limits.MaxHistoryMessages {
		return &APIError{
			Code:    ErrCodePayloadTooLarge,
			Message: fmt.Sprintf("history.messages exceeds %d items", limits.MaxHistoryMessages),
		}
	}
	for i, m := range r.History.Messages {
		// Trust boundary: clients may only supply "user" or "assistant" turns.
		if m.Role != "user" && m.Role != "assistant" {
			return &APIError{
				Code:    ErrCodeInvalidRole,
				Message: fmt.Sprintf("history.messages[%d].role %q not allowed (only user or assistant)", i, m.Role),
			}
		}
		if limits.MaxMessageChars > 0 && len(m.Content) > limits.MaxMessageChars {
			return &APIError{
				Code:    ErrCodePayloadTooLarge,
				Message: fmt.Sprintf("history.messages[%d].content exceeds %d chars", i, limits.MaxMessageChars),
			}
		}
	}
	if r.Pinned.Resume != nil && limits.MaxResumeChars > 0 && len(r.Pinned.Resume.Text) > limits.MaxResumeChars {
		return &APIError{
			Code:    ErrCodePayloadTooLarge,
			Message: fmt.Sprintf("pinned.resume.text exceeds %d chars", limits.MaxResumeChars),
		}
	}
	return nil
}

func IsAPIError(err error) (*APIError, bool) {
	var ae *APIError
	if errors.As(err, &ae) {
		return ae, true
	}
	return nil, false
}
