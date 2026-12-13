package tools

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestLocalFetcher(t *testing.T) {
	dir := t.TempDir()
	want := "Alice Student\nSkills: Go, Postgres"
	if err := os.WriteFile(filepath.Join(dir, "resume.txt"), []byte(want), 0o600); err != nil {
		t.Fatalf("write temp file: %v", err)
	}

	fetcher := NewLocalFetcher(dir)

	rc, err := fetcher.Fetch(context.Background(), "resume.txt")
	if err != nil {
		t.Fatalf("Fetch failed: %v", err)
	}
	defer rc.Close()

	gotBytes, err := io.ReadAll(rc)
	if err != nil {
		t.Fatalf("read body: %v", err)
	}
	if string(gotBytes) != want {
		t.Fatalf("got %q, want %q", string(gotBytes), want)
	}
}

func TestMultiFetcherRouting(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "local.txt"), []byte("from-local"), 0o600); err != nil {
		t.Fatalf("write local file: %v", err)
	}

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte("from-http"))
	}))
	defer srv.Close()

	multi := NewMultiFetcher(nil, NewHTTPFetcher(), NewLocalFetcher(dir))

	// 1. Local fallback
	rc, err := multi.Fetch(context.Background(), "local.txt")
	if err != nil {
		t.Fatalf("local fetch failed: %v", err)
	}
	b, _ := io.ReadAll(rc)
	rc.Close()
	if string(b) != "from-local" {
		t.Fatalf("got %q, want from-local", string(b))
	}

	// 2. HTTP URL
	rc, err = multi.Fetch(context.Background(), srv.URL+"/resume.txt")
	if err != nil {
		t.Fatalf("http fetch failed: %v", err)
	}
	b, _ = io.ReadAll(rc)
	rc.Close()
	if string(b) != "from-http" {
		t.Fatalf("got %q, want from-http", string(b))
	}

	// 3. gs:// without GCS configured returns clear error
	if _, err := multi.Fetch(context.Background(), "gs://my-bucket/resume.pdf"); err == nil {
		t.Fatal("expected error for unconfigured gcs fetcher, got nil")
	}
}
