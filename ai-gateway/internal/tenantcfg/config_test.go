package tenantcfg

import (
	"context"
	"errors"
	"testing"
	"time"
)

type failingStore struct{ ConfigStore }

func (f *failingStore) GetActive(_ context.Context, _ string) (*ConfigVersion, error) {
	return nil, errors.New("postgres down")
}

func TestLayeredResolutionAndClamping(t *testing.T) {
	store := NewMemoryConfigStore()
	_, err := store.SaveVersion(context.Background(), "t1", "enterprise", "admin", Config{
		MaxContextTokens: 20000,
	})
	if err != nil {
		t.Fatalf("SaveVersion failed: %v", err)
	}

	resolver := NewResolver(store, time.Minute, map[string]bool{"summarize": true})

	// Request tries to raise max_context_tokens above tenant's 20000 -> clamped to 20000.
	res, err := resolver.ResolveForTenant(context.Background(), "t1", map[string]any{
		"max_context_tokens": 99999,
	})
	if err != nil {
		t.Fatalf("ResolveForTenant failed: %v", err)
	}
	if res.Config.MaxContextTokens != 20000 {
		t.Fatalf("expected clamped 20000, got %d", res.Config.MaxContextTokens)
	}
	if res.Config.Features["summarize"] {
		t.Fatal("expected global kill switch to disable summarize")
	}

	// Rollback creates v2 with previous state (or v1 after invalid edit).
	if _, err := store.SaveVersion(context.Background(), "t1", "free", "admin", Config{MaxContextTokens: 2000}); err != nil {
		t.Fatalf("SaveVersion v2 failed: %v", err)
	}
	rb, err := store.Rollback(context.Background(), "t1", 1, "admin")
	if err != nil || rb.Version != 3 || rb.Config.MaxContextTokens != 20000 {
		t.Fatalf("unexpected rollback: %+v err=%v", rb, err)
	}
}

func TestLastKnownGoodFallback(t *testing.T) {
	mem := NewMemoryConfigStore()
	_, _ = mem.SaveVersion(context.Background(), "t1", "standard", "admin", Config{MaxContextTokens: 16000})

	resolver := NewResolver(mem, 1*time.Millisecond, nil)
	if _, err := resolver.ResolveForTenant(context.Background(), "t1", nil); err != nil {
		t.Fatalf("initial resolve failed: %v", err)
	}

	// Simulate Postgres going down after cache expires.
	time.Sleep(5 * time.Millisecond)
	resolver.store = &failingStore{}

	res, err := resolver.ResolveForTenant(context.Background(), "t1", nil)
	if err != nil {
		t.Fatalf("expected last-known-good fallback, got %v", err)
	}
	if !res.Stale || res.Config.MaxContextTokens != 16000 {
		t.Fatalf("expected stale=true and 16000, got %+v", res)
	}
}
