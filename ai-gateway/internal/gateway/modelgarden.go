package gateway

import (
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

	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
)

const defaultModelGardenLocation = "us-central1"

// ModelGardenConfig configures the Vertex AI Model Garden OpenAI-compatible client.
type ModelGardenConfig struct {
	ProjectID    string
	Location     string
	DefaultModel string
}

// ModelGardenClient calls Vertex AI Model Garden using GCP service credentials (ADC).
type ModelGardenClient struct {
	endpoint     string
	defaultModel string
	tokenSource  oauth2.TokenSource
	httpClient   *http.Client
}

// NewModelGardenClient initializes a ModelGardenClient using Application Default Credentials.
func NewModelGardenClient(ctx context.Context, cfg ModelGardenConfig) (*ModelGardenClient, error) {
	project := strings.TrimSpace(cfg.ProjectID)
	if project == "" {
		return nil, errors.New("GCP_PROJECT_ID is required for Model Garden")
	}
	location := strings.TrimSpace(cfg.Location)
	if location == "" {
		location = defaultModelGardenLocation
	}

	ts, err := google.DefaultTokenSource(ctx, "https://www.googleapis.com/auth/cloud-platform")
	if err != nil {
		return nil, fmt.Errorf("load gcp default credentials: %w", err)
	}

	dialer := &net.Dialer{Timeout: 10 * time.Second}
	endpoint := fmt.Sprintf(
		"https://%s-aiplatform.googleapis.com/v1beta1/projects/%s/locations/%s/endpoints/openapi/chat/completions",
		location, project, location,
	)

	return &ModelGardenClient{
		endpoint:     endpoint,
		defaultModel: strings.TrimSpace(cfg.DefaultModel),
		tokenSource:  ts,
		httpClient: &http.Client{
			Timeout: 30 * time.Second,
			Transport: &http.Transport{
				Proxy: http.ProxyFromEnvironment,
				DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
					return dialer.DialContext(ctx, "tcp4", addr)
				},
			},
		},
	}, nil
}

type openAIChatRequest struct {
	Model          string              `json:"model"`
	Messages       []openAIChatMessage `json:"messages"`
	Temperature    float64             `json:"temperature,omitempty"`
	MaxTokens      int                 `json:"max_tokens,omitempty"`
	ResponseFormat *openAIRespFormat   `json:"response_format,omitempty"`
}

type openAIChatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type openAIRespFormat struct {
	Type string `json:"type"`
}

type openAIChatResponse struct {
	Model   string `json:"model"`
	Choices []struct {
		Message openAIChatMessage `json:"message"`
	} `json:"choices"`
	Usage struct {
		PromptTokens     int `json:"prompt_tokens"`
		CompletionTokens int `json:"completion_tokens"`
	} `json:"usage"`
}

// Generate implements gateway.Provider against Vertex AI Model Garden.
func (c *ModelGardenClient) Generate(ctx context.Context, req GenerateRequest) (GenerateResponse, error) {
	model := c.defaultModel
	if model == "" {
		model = req.Model
	}
	if model == "" {
		return GenerateResponse{}, errors.New("model garden model is required")
	}

	tok, err := c.tokenSource.Token()
	if err != nil {
		return GenerateResponse{}, fmt.Errorf("fetch gcp access token: %w", err)
	}

	messages := make([]openAIChatMessage, 0, len(req.Messages)+2)
	if req.SystemPrompt != "" {
		messages = append(messages, openAIChatMessage{Role: "system", Content: req.SystemPrompt})
	}
	if len(req.Messages) > 0 {
		for _, m := range req.Messages {
			role := m.Role
			if role == "model" {
				role = "assistant"
			}
			messages = append(messages, openAIChatMessage{Role: role, Content: m.Text})
		}
	} else {
		messages = append(messages, openAIChatMessage{Role: "user", Content: req.Prompt})
	}

	payload := openAIChatRequest{
		Model:       model,
		Messages:    messages,
		Temperature: req.Temperature,
		MaxTokens:   req.MaxTokens,
	}
	if req.ResponseMimeType == "application/json" {
		payload.ResponseFormat = &openAIRespFormat{Type: "json_object"}
	}

	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		return GenerateResponse{}, fmt.Errorf("marshal model garden request: %w", err)
	}

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, c.endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return GenerateResponse{}, fmt.Errorf("build model garden request: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Authorization", "Bearer "+tok.AccessToken)

	resp, err := c.httpClient.Do(httpReq)
	if err != nil {
		return GenerateResponse{}, fmt.Errorf("call model garden: %w", err)
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return GenerateResponse{}, fmt.Errorf("read model garden response: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		return GenerateResponse{}, &UpstreamError{
			Provider:   "model-garden",
			StatusCode: resp.StatusCode,
			Message:    strings.TrimSpace(string(respBytes)),
			Retryable:  resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode >= 500,
		}
	}

	var parsed openAIChatResponse
	if err := json.Unmarshal(respBytes, &parsed); err != nil {
		return GenerateResponse{}, fmt.Errorf("decode model garden response: %w", err)
	}
	if len(parsed.Choices) == 0 {
		return GenerateResponse{}, errors.New("model garden returned no choices")
	}

	return GenerateResponse{
		Text:      parsed.Choices[0].Message.Content,
		Model:     parsed.Model,
		TokensIn:  parsed.Usage.PromptTokens,
		TokensOut: parsed.Usage.CompletionTokens,
	}, nil
}
