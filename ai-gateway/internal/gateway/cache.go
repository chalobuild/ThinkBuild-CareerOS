package gateway

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log/slog"
	"time"
)

// CacheStore is a minimal key-value cache interface (implemented by Redis or in-memory fakes).
type CacheStore interface {
	Get(ctx context.Context, key string) ([]byte, bool, error)
	Set(ctx context.Context, key string, value []byte, ttl time.Duration) error
}

// CacheProvider caches exact-match GenerateResponses and fails open if the cache errors.
type CacheProvider struct {
	next  Provider
	store CacheStore
	ttl   time.Duration
}

// WithCache wraps a Provider with response caching.
func WithCache(next Provider, store CacheStore, ttl time.Duration) *CacheProvider {
	if ttl <= 0 {
		ttl = 24 * time.Hour
	}
	return &CacheProvider{
		next:  next,
		store: store,
		ttl:   ttl,
	}
}

func (c *CacheProvider) Generate(ctx context.Context, req GenerateRequest) (GenerateResponse, error) {
	if c.store == nil || req.SkipCache {
		return c.next.Generate(ctx, req)
	}

	key, err := cacheKey(req)
	if err == nil {
		if raw, hit, getErr := c.store.Get(ctx, key); getErr != nil {
			// Fail open: cache outages must never break LLM calls.
			slog.Warn("cache get failed, bypassing cache", "error", getErr)
		} else if hit {
			var cached GenerateResponse
			if uErr := json.Unmarshal(raw, &cached); uErr == nil {
				cached.Cached = true
				return cached, nil
			}
		}
	}

	resp, err := c.next.Generate(ctx, req)
	if err != nil {
		return GenerateResponse{}, err
	}

	if key != "" {
		if raw, mErr := json.Marshal(resp); mErr == nil {
			if setErr := c.store.Set(ctx, key, raw, c.ttl); setErr != nil {
				slog.Warn("cache set failed", "error", setErr)
			}
		}
	}

	return resp, nil
}

// GenerateStream delegates streaming calls directly to the underlying StreamProvider.
func (c *CacheProvider) GenerateStream(ctx context.Context, req GenerateRequest) (<-chan StreamChunk, error) {
	sp, ok := c.next.(StreamProvider)
	if !ok {
		return nil, errors.New("underlying provider does not support streaming")
	}
	return sp.GenerateStream(ctx, req)
}

func cacheKey(req GenerateRequest) (string, error) {
	payload, err := json.Marshal(req)
	if err != nil {
		return "", err
	}
	tenant := req.TenantID
	if tenant == "" {
		tenant = "default"
	}
	sum := sha256.Sum256(payload)
	return "llm:resp:" + tenant + ":" + hex.EncodeToString(sum[:]), nil
}
