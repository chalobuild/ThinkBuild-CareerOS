package gateway

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"golang.org/x/oauth2"
)

type staticTokenSource struct{}

func (staticTokenSource) Token() (*oauth2.Token, error) {
	return &oauth2.Token{AccessToken: "test-token"}, nil
}

func TestGeminiMultiTurnRoleMapping(t *testing.T) {
	var captured geminiRequest
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(body, &captured)
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"candidates":[{"content":{"parts":[{"text":"ok"}]}}]}`))
	}))
	defer srv.Close()

	client, err := NewGeminiClient("test-key")
	if err != nil {
		t.Fatalf("NewGeminiClient: %v", err)
	}
	client.baseURL = srv.URL

	_, err = client.Generate(context.Background(), GenerateRequest{
		Messages: []Message{
			{Role: "user", Text: "Hi"},
			{Role: "assistant", Text: "Hello!"},
			{Role: "user", Text: "Check my resume"},
		},
	})
	if err != nil {
		t.Fatalf("Generate: %v", err)
	}

	if len(captured.Contents) != 3 {
		t.Fatalf("expected 3 contents, got %d", len(captured.Contents))
	}
	if captured.Contents[1].Role != "model" {
		t.Fatalf("expected assistant to map to model, got %q", captured.Contents[1].Role)
	}
}

func TestModelGardenMultiTurnMapping(t *testing.T) {
	var captured openAIChatRequest
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(body, &captured)
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"model":"llama-3.3","choices":[{"message":{"role":"assistant","content":"ok"}}]}`))
	}))
	defer srv.Close()

	mg := &ModelGardenClient{
		endpoint:     srv.URL,
		defaultModel: "llama-3.3",
		tokenSource:  staticTokenSource{},
		httpClient:   srv.Client(),
	}

	_, err := mg.Generate(context.Background(), GenerateRequest{
		SystemPrompt: "Be concise.",
		Messages: []Message{
			{Role: "user", Text: "Hi"},
			{Role: "model", Text: "Hello!"},
		},
	})
	if err != nil {
		t.Fatalf("ModelGarden Generate: %v", err)
	}

	if len(captured.Messages) != 3 {
		t.Fatalf("expected system + 2 messages, got %d", len(captured.Messages))
	}
	if captured.Messages[0].Role != "system" || captured.Messages[2].Role != "assistant" {
		t.Fatalf("unexpected roles: %+v", captured.Messages)
	}
}

func TestCacheBypassAndTenantIsolation(t *testing.T) {
	stub := &stubProvider{resp: GenerateResponse{Text: "reply"}}
	cache := newFakeCache()
	cp := WithCache(stub, cache, 0)

	// 1. SkipCache bypasses cache completely
	resp, err := cp.Generate(context.Background(), GenerateRequest{Prompt: "hello", TenantID: "t1", SkipCache: true})
	if err != nil || resp.Cached {
		t.Fatalf("expected uncached response, err=%v resp=%+v", err, resp)
	}
	if len(cache.data) != 0 {
		t.Fatalf("expected empty cache when SkipCache=true, got %d entries", len(cache.data))
	}

	// 2. Different tenants do not share cache entries
	_, _ = cp.Generate(context.Background(), GenerateRequest{Prompt: "hello", TenantID: "tenant-a"})
	second, _ := cp.Generate(context.Background(), GenerateRequest{Prompt: "hello", TenantID: "tenant-b"})
	if second.Cached {
		t.Fatal("tenant-b should not receive tenant-a's cached response")
	}
	if stub.calls != 3 {
		t.Fatalf("expected 3 upstream calls, got %d", stub.calls)
	}
}
