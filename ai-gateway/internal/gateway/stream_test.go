package gateway

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestGeminiGenerateStream(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.Contains(r.URL.RawQuery, "alt=sse") {
			t.Fatalf("expected alt=sse query, got %q", r.URL.RawQuery)
		}
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"Hello \"}]}}]}\n\n")
		fmt.Fprint(w, "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"world!\"}]}}],\"usageMetadata\":{\"promptTokenCount\":5,\"candidatesTokenCount\":2}}\n\n")
	}))
	defer srv.Close()

	client, err := NewGeminiClient("test-key")
	if err != nil {
		t.Fatalf("NewGeminiClient: %v", err)
	}
	client.baseURL = srv.URL

	ch, err := client.GenerateStream(context.Background(), GenerateRequest{Prompt: "say hi"})
	if err != nil {
		t.Fatalf("GenerateStream: %v", err)
	}

	var full strings.Builder
	var doneChunk StreamChunk
	for chunk := range ch {
		if chunk.Err != nil {
			t.Fatalf("unexpected chunk error: %v", chunk.Err)
		}
		full.WriteString(chunk.Delta)
		if chunk.Done {
			doneChunk = chunk
		}
	}

	if full.String() != "Hello world!" {
		t.Fatalf("got %q, want %q", full.String(), "Hello world!")
	}
	if !doneChunk.Done || doneChunk.TokensIn != 5 || doneChunk.TokensOut != 2 {
		t.Fatalf("unexpected done chunk: %+v", doneChunk)
	}
}

func TestFallbackGenerateStreamPreFirstToken(t *testing.T) {
	failingSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusServiceUnavailable)
	}))
	defer failingSrv.Close()

	healthySrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"fallback-ok\"}]}}]}\n\n")
	}))
	defer healthySrv.Close()

	p1, _ := NewGeminiClient("k1")
	p1.baseURL = failingSrv.URL
	p2, _ := NewGeminiClient("k2")
	p2.baseURL = healthySrv.URL

	fb := NewFallbackProvider(p1, p2)
	ch, err := fb.GenerateStream(context.Background(), GenerateRequest{Prompt: "hi"})
	if err != nil {
		t.Fatalf("expected fallback stream to succeed, got %v", err)
	}

	var got string
	for c := range ch {
		got += c.Delta
	}
	if got != "fallback-ok" {
		t.Fatalf("got %q, want fallback-ok", got)
	}
}
