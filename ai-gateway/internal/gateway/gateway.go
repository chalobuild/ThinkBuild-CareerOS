package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
)

// ToolSpec describes a function the LLM can call.
type ToolSpec struct {
	Name        string         `json:"name"`
	Description string         `json:"description"`
	Parameters  map[string]any `json:"parameters"`
}

// ToolCall is a function invocation requested by the LLM.
type ToolCall struct {
	Name string          `json:"name"`
	Args json.RawMessage `json:"args"`
}

// ToolResult carries the output of executing a ToolCall back to the LLM.
type ToolResult struct {
	Name   string `json:"name"`
	Result any    `json:"result,omitempty"`
	Error  string `json:"error,omitempty"`
}

// Message represents a single turn in a multi-turn or tool-calling conversation.
type Message struct {
	Role       string      `json:"role"` // "user", "model", or "tool"
	Text       string      `json:"text,omitempty"`
	ToolCalls  []ToolCall  `json:"tool_calls,omitempty"`
	ToolResult *ToolResult `json:"tool_result,omitempty"`
}

// GenerateRequest is the provider-agnostic input to an LLM.
type GenerateRequest struct {
	Model            string
	SystemPrompt     string
	Prompt           string
	Messages         []Message
	Tools            []ToolSpec
	Temperature      float64
	MaxTokens        int
	ResponseMimeType string
	ResponseSchema   map[string]any
	TenantID         string `json:"-"`
	SkipCache        bool   `json:"-"`
}

// GenerateResponse is the normalized output from any LLM provider.
type GenerateResponse struct {
	Text      string
	Model     string
	TokensIn  int
	TokensOut int
	Cached    bool
	ToolCalls []ToolCall
}

// Provider is implemented by every LLM backend (Gemini, GCP Model Garden, resilience wrappers).
type Provider interface {
	Generate(ctx context.Context, req GenerateRequest) (GenerateResponse, error)
}

// StreamChunk represents a single token/delta or terminal event from a streaming LLM call.
type StreamChunk struct {
	Delta     string `json:"delta,omitempty"`
	Done      bool   `json:"done,omitempty"`
	Model     string `json:"model,omitempty"`
	TokensIn  int    `json:"tokens_in,omitempty"`
	TokensOut int    `json:"tokens_out,omitempty"`
	Err       error  `json:"-"`
}

// StreamProvider is optionally implemented by providers that support token-by-token streaming.
type StreamProvider interface {
	GenerateStream(ctx context.Context, req GenerateRequest) (<-chan StreamChunk, error)
}

// UpstreamError represents a non-200 response from an LLM provider.
type UpstreamError struct {
	Provider   string
	StatusCode int
	Message    string
	Retryable  bool
}

func (e *UpstreamError) Error() string {
	return fmt.Sprintf("%s returned status %d: %s", e.Provider, e.StatusCode, e.Message)
}

// IsRetryable returns true for transient failures (429, 5xx, timeouts) and false for 4xx/cancelled contexts.
func IsRetryable(err error) bool {
	if err == nil || errors.Is(err, context.Canceled) {
		return false
	}

	var ue *UpstreamError
	if errors.As(err, &ue) {
		return ue.Retryable
	}

	if errors.Is(err, context.DeadlineExceeded) {
		return true
	}

	var ne net.Error
	if errors.As(err, &ne) && ne.Timeout() {
		return true
	}

	return false
}
