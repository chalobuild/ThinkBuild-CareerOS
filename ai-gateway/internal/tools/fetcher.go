package tools

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"cloud.google.com/go/storage"
)

// FileFetcher abstracts where a resume file comes from (GCS, HTTP, or local dataset/).
type FileFetcher interface {
	Fetch(ctx context.Context, uri string) (io.ReadCloser, error)
}

// LocalFetcher reads files from a local directory (used as a fallback for testing).
type LocalFetcher struct {
	baseDir string
}

// NewLocalFetcher creates a LocalFetcher rooted at baseDir (e.g. "dataset").
func NewLocalFetcher(baseDir string) *LocalFetcher {
	return &LocalFetcher{baseDir: baseDir}
}

func (f *LocalFetcher) Fetch(_ context.Context, uri string) (io.ReadCloser, error) {
	name := strings.TrimPrefix(uri, "local://")
	clean := filepath.Base(name)
	if clean == "." || clean == "/" || clean == "" {
		return nil, errors.New("invalid local file path")
	}

	fullPath := filepath.Join(f.baseDir, clean)
	file, err := os.Open(fullPath)
	if err != nil {
		return nil, fmt.Errorf("open local file %q: %w", fullPath, err)
	}
	return file, nil
}

// HTTPFetcher downloads files over HTTP/HTTPS (e.g. signed URLs).
type HTTPFetcher struct {
	client *http.Client
}

// NewHTTPFetcher creates an HTTPFetcher with a safe timeout and IPv4 dialer.
func NewHTTPFetcher() *HTTPFetcher {
	dialer := &net.Dialer{Timeout: 10 * time.Second}
	return &HTTPFetcher{
		client: &http.Client{
			Timeout: 30 * time.Second,
			Transport: &http.Transport{
				Proxy: http.ProxyFromEnvironment,
				DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
					return dialer.DialContext(ctx, "tcp4", addr)
				},
			},
		},
	}
}

func (f *HTTPFetcher) Fetch(ctx context.Context, uri string) (io.ReadCloser, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, uri, nil)
	if err != nil {
		return nil, fmt.Errorf("build http fetch request: %w", err)
	}

	resp, err := f.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("fetch url: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		resp.Body.Close()
		return nil, fmt.Errorf("fetch url returned status %d", resp.StatusCode)
	}

	return resp.Body, nil
}

// GCSFetcher reads objects from gs://bucket/object using Application Default Credentials.
type GCSFetcher struct {
	client *storage.Client
}

// NewGCSFetcher initializes a GCS client using GCP service credentials.
func NewGCSFetcher(ctx context.Context) (*GCSFetcher, error) {
	client, err := storage.NewClient(ctx)
	if err != nil {
		return nil, fmt.Errorf("create gcs client: %w", err)
	}
	return &GCSFetcher{client: client}, nil
}

func (f *GCSFetcher) Fetch(ctx context.Context, uri string) (io.ReadCloser, error) {
	trimmed := strings.TrimPrefix(uri, "gs://")
	bucket, object, ok := strings.Cut(trimmed, "/")
	if !ok || bucket == "" || object == "" {
		return nil, fmt.Errorf("invalid gsutil uri %q (expected gs://bucket/object)", uri)
	}

	rc, err := f.client.Bucket(bucket).Object(object).NewReader(ctx)
	if err != nil {
		return nil, fmt.Errorf("read gcs object %q: %w", uri, err)
	}
	return rc, nil
}

// Close releases the underlying GCS client connections.
func (f *GCSFetcher) Close() error {
	if f.client == nil {
		return nil
	}
	return f.client.Close()
}

// MultiFetcher routes gs://, http(s)://, and local filenames to the right FileFetcher.
type MultiFetcher struct {
	gcs   FileFetcher
	http  FileFetcher
	local FileFetcher
}

// NewMultiFetcher wires GCS (optional, may be nil locally), HTTP, and local dataset fallback.
func NewMultiFetcher(gcs FileFetcher, httpFetcher FileFetcher, local FileFetcher) *MultiFetcher {
	return &MultiFetcher{
		gcs:   gcs,
		http:  httpFetcher,
		local: local,
	}
}

func (m *MultiFetcher) Fetch(ctx context.Context, uri string) (io.ReadCloser, error) {
	switch {
	case strings.HasPrefix(uri, "gs://"):
		if m.gcs == nil {
			return nil, errors.New("gcs fetcher not configured (missing GCP credentials)")
		}
		return m.gcs.Fetch(ctx, uri)
	case strings.HasPrefix(uri, "http://"), strings.HasPrefix(uri, "https://"):
		if m.http == nil {
			return nil, errors.New("http fetcher not configured")
		}
		return m.http.Fetch(ctx, uri)
	default:
		if m.local == nil {
			return nil, errors.New("local fetcher not configured")
		}
		return m.local.Fetch(ctx, uri)
	}
}
