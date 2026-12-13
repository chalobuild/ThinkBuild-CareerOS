package gateway

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"strings"
	"time"
)

const (
	defaultGeminiBaseURL = "https://generativelanguage.googleapis.com/v1beta"
	defaultGeminiModel   = "gemini-3.5-flash-lite"
)

// GeminiClient calls the Google Gemini generateContent REST API.
type GeminiClient struct {
	apiKey     string
	baseURL    string
	httpClient *http.Client
}

// NewGeminiClient constructs a GeminiClient with a safe default HTTP timeout.
func NewGeminiClient(apiKey string) (*GeminiClient, error) {
	key := strings.TrimSpace(apiKey)
	if key == "" {
		return nil, errors.New("gemini api key is required")
	}

	dialer := &net.Dialer{Timeout: 10 * time.Second}
	transport := &http.Transport{
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			return dialer.DialContext(ctx, "tcp4", addr)
		},
	}
	return &GeminiClient{
		apiKey:  key,
		baseURL: defaultGeminiBaseURL,
		httpClient: &http.Client{
			Timeout:   30 * time.Second,
			Transport: transport,
		},
	}, nil
}

// Request/response DTOs for Gemini's generateContent endpoint.
// Kept unexported (lowercase) because callers only see gateway.GenerateRequest/Response.
type geminiRequest struct {
	SystemInstruction *geminiContent    `json:"systemInstruction,omitempty"`
	Contents          []geminiContent   `json:"contents"`
	Tools             []geminiTool      `json:"tools,omitempty"`
	GenerationConfig  *generationConfig `json:"generationConfig,omitempty"`
}

type geminiTool struct {
	FunctionDeclarations []ToolSpec `json:"functionDeclarations"`
}

type geminiContent struct {
	Role  string       `json:"role,omitempty"`
	Parts []geminiPart `json:"parts"`
}

type geminiPart struct {
	Text             string              `json:"text,omitempty"`
	FunctionCall     *geminiFunctionCall `json:"functionCall,omitempty"`
	FunctionResponse *geminiFunctionResp `json:"functionResponse,omitempty"`
}

type geminiFunctionCall struct {
	Name string          `json:"name"`
	Args json.RawMessage `json:"args"`
}

type geminiFunctionResp struct {
	Name     string `json:"name"`
	Response any    `json:"response"`
}

type generationConfig struct {
	Temperature      float64        `json:"temperature,omitempty"`
	MaxOutputTokens  int            `json:"maxOutputTokens,omitempty"`
	ResponseMimeType string         `json:"responseMimeType,omitempty"`
	ResponseSchema   map[string]any `json:"responseSchema,omitempty"`
}

type geminiResponse struct {
	Candidates []struct {
		Content geminiContent `json:"content"`
	} `json:"candidates"`
	UsageMetadata struct {
		PromptTokenCount     int `json:"promptTokenCount"`
		CandidatesTokenCount int `json:"candidatesTokenCount"`
	} `json:"usageMetadata"`
}

func (c *GeminiClient) buildPayload(req GenerateRequest) (geminiRequest, string) {
	model := req.Model
	if model == "" {
		model = defaultGeminiModel
	}

	maxTokens := req.MaxTokens
	if maxTokens == 0 {
		maxTokens = 2048
	}

	var contents []geminiContent
	if len(req.Messages) > 0 {
		for _, m := range req.Messages {
			var parts []geminiPart
			if m.Text != "" {
				parts = append(parts, geminiPart{Text: m.Text})
			}
			for _, tc := range m.ToolCalls {
				parts = append(parts, geminiPart{
					FunctionCall: &geminiFunctionCall{Name: tc.Name, Args: tc.Args},
				})
			}
			if m.ToolResult != nil {
				respObj := map[string]any{"result": m.ToolResult.Result}
				if m.ToolResult.Error != "" {
					respObj = map[string]any{"error": m.ToolResult.Error}
				}
				parts = append(parts, geminiPart{
					FunctionResponse: &geminiFunctionResp{Name: m.ToolResult.Name, Response: respObj},
				})
			}
			role := m.Role
			switch role {
			case "tool":
				role = "user"
			case "assistant":
				role = "model"
			}
			contents = append(contents, geminiContent{Role: role, Parts: parts})
		}
	} else {
		contents = []geminiContent{
			{
				Role:  "user",
				Parts: []geminiPart{{Text: req.Prompt}},
			},
		}
	}

	payload := geminiRequest{
		Contents: contents,
		GenerationConfig: &generationConfig{
			Temperature:      req.Temperature,
			MaxOutputTokens:  maxTokens,
			ResponseMimeType: req.ResponseMimeType,
			ResponseSchema:   req.ResponseSchema,
		},
	}

	if len(req.Tools) > 0 {
		payload.Tools = []geminiTool{{FunctionDeclarations: req.Tools}}
	}

	if req.SystemPrompt != "" {
		payload.SystemInstruction = &geminiContent{
			Parts: []geminiPart{{Text: req.SystemPrompt}},
		}
	}
	return payload, model
}

// Generate implements the Provider interface.
// Notice the receiver (c *GeminiClient) — this attaches the method to GeminiClient.
func (c *GeminiClient) Generate(ctx context.Context, req GenerateRequest) (GenerateResponse, error) {
	payload, model := c.buildPayload(req)

	jsonBytes, err := json.Marshal(payload)
	if err != nil {
		return GenerateResponse{}, fmt.Errorf("marshal gemini request: %w", err)
	}

	url := fmt.Sprintf("%s/models/%s:generateContent", c.baseURL, model)
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(jsonBytes))
	if err != nil {
		return GenerateResponse{}, fmt.Errorf("build gemini http request: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("x-goog-api-key", c.apiKey)

	resp, err := c.httpClient.Do(httpReq)
	if err != nil {
		return GenerateResponse{}, fmt.Errorf("call gemini: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return GenerateResponse{}, fmt.Errorf("read gemini response: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		return GenerateResponse{}, &UpstreamError{
			Provider:   "gemini",
			StatusCode: resp.StatusCode,
			Message:    strings.TrimSpace(string(body)),
			Retryable:  resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode >= 500,
		}
	}

	var parsed geminiResponse
	if err := json.Unmarshal(body, &parsed); err != nil {
		return GenerateResponse{}, fmt.Errorf("decode gemini response: %w", err)
	}

	if len(parsed.Candidates) == 0 || len(parsed.Candidates[0].Content.Parts) == 0 {
		return GenerateResponse{}, errors.New("gemini returned no candidates")
	}

	var textParts []string
	var toolCalls []ToolCall
	for _, p := range parsed.Candidates[0].Content.Parts {
		if p.Text != "" {
			textParts = append(textParts, p.Text)
		}
		if p.FunctionCall != nil {
			toolCalls = append(toolCalls, ToolCall{
				Name: p.FunctionCall.Name,
				Args: p.FunctionCall.Args,
			})
		}
	}

	return GenerateResponse{
		Text:      strings.Join(textParts, ""),
		Model:     model,
		TokensIn:  parsed.UsageMetadata.PromptTokenCount,
		TokensOut: parsed.UsageMetadata.CandidatesTokenCount,
		ToolCalls: toolCalls,
	}, nil
}

// GenerateStream implements StreamProvider using Gemini's :streamGenerateContent?alt=sse endpoint.
func (c *GeminiClient) GenerateStream(ctx context.Context, req GenerateRequest) (<-chan StreamChunk, error) {
	payload, model := c.buildPayload(req)

	jsonBytes, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("marshal gemini stream request: %w", err)
	}

	url := fmt.Sprintf("%s/models/%s:streamGenerateContent?alt=sse", c.baseURL, model)
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(jsonBytes))
	if err != nil {
		return nil, fmt.Errorf("build gemini stream request: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("x-goog-api-key", c.apiKey)

	resp, err := c.httpClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("call gemini stream: %w", err)
	}

	// Pre-stream errors are returned synchronously so FallbackProvider can fail over before the first token.
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		return nil, &UpstreamError{
			Provider:   "gemini",
			StatusCode: resp.StatusCode,
			Message:    strings.TrimSpace(string(body)),
			Retryable:  resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode >= 500,
		}
	}

	ch := make(chan StreamChunk, 16)
	go func() {
		defer resp.Body.Close()
		defer close(ch)

		scanner := bufio.NewScanner(resp.Body)
		scanner.Buffer(make([]byte, 64*1024), 1024*1024)

		var lastIn, lastOut int
		for scanner.Scan() {
			line := strings.TrimSpace(scanner.Text())
			if !strings.HasPrefix(line, "data:") {
				continue
			}
			raw := strings.TrimSpace(strings.TrimPrefix(line, "data:"))
			if raw == "" || raw == "[DONE]" {
				continue
			}

			var parsed geminiResponse
			if err := json.Unmarshal([]byte(raw), &parsed); err != nil {
				select {
				case <-ctx.Done():
				case ch <- StreamChunk{Err: fmt.Errorf("decode stream chunk: %w", err)}:
				}
				return
			}

			if parsed.UsageMetadata.PromptTokenCount > 0 {
				lastIn = parsed.UsageMetadata.PromptTokenCount
			}
			if parsed.UsageMetadata.CandidatesTokenCount > 0 {
				lastOut = parsed.UsageMetadata.CandidatesTokenCount
			}

			if len(parsed.Candidates) > 0 && len(parsed.Candidates[0].Content.Parts) > 0 {
				delta := parsed.Candidates[0].Content.Parts[0].Text
				if delta != "" {
					select {
					case <-ctx.Done():
						return
					case ch <- StreamChunk{Delta: delta, Model: model}:
					}
				}
			}
		}

		if err := scanner.Err(); err != nil && !errors.Is(err, context.Canceled) {
			select {
			case <-ctx.Done():
			case ch <- StreamChunk{Err: fmt.Errorf("read gemini stream: %w", err)}:
			}
			return
		}

		select {
		case <-ctx.Done():
		case ch <- StreamChunk{Done: true, Model: model, TokensIn: lastIn, TokensOut: lastOut}:
		}
	}()

	return ch, nil
}
