package gateway

import (
	"context"
	"errors"
	"testing"
	"time"
)

type fakeCache struct {
	data   map[string][]byte
	getErr error
	setErr error
}

func newFakeCache() *fakeCache {
	return &fakeCache{data: make(map[string][]byte)}
}

func (f *fakeCache) Get(_ context.Context, key string) ([]byte, bool, error) {
	if f.getErr != nil {
		return nil, false, f.getErr
	}
	v, ok := f.data[key]
	return v, ok, nil
}

func (f *fakeCache) Set(_ context.Context, key string, value []byte, _ time.Duration) error {
	if f.setErr != nil {
		return f.setErr
	}
	f.data[key] = value
	return nil
}

func TestCacheProvider(t *testing.T) {
	t.Run("caches response on second identical call", func(t *testing.T) {
		stub := &stubProvider{resp: GenerateResponse{Text: "cached-hello", Model: "gemini-3.8-flash", TokensOut: 5}}
		cache := newFakeCache()
		cp := WithCache(stub, cache, time.Hour)

		req := GenerateRequest{Prompt: "hello"}

		first, err := cp.Generate(context.Background(), req)
		if err != nil {
			t.Fatalf("first call failed: %v", err)
		}
		if first.Cached {
			t.Fatal("first call should not be marked cached")
		}

		second, err := cp.Generate(context.Background(), req)
		if err != nil {
			t.Fatalf("second call failed: %v", err)
		}
		if !second.Cached || second.Text != "cached-hello" {
			t.Fatalf("expected cached response, got %+v", second)
		}
		if stub.calls != 1 {
			t.Fatalf("expected underlying provider to be called once, got %d", stub.calls)
		}
	})

	t.Run("fails open when cache errors", func(t *testing.T) {
		stub := &stubProvider{resp: GenerateResponse{Text: "live-response"}}
		cache := &fakeCache{getErr: errors.New("redis down"), setErr: errors.New("redis down")}
		cp := WithCache(stub, cache, time.Hour)

		got, err := cp.Generate(context.Background(), GenerateRequest{Prompt: "hello"})
		if err != nil {
			t.Fatalf("expected fail-open success, got %v", err)
		}
		if got.Text != "live-response" || got.Cached {
			t.Fatalf("unexpected response: %+v", got)
		}
	})
}
