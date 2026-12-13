package sources

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/thinkbuild/ai-gateway/internal/artifacts"
	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
	"github.com/thinkbuild/ai-gateway/internal/gateway"
)

// HistorySource resolves or hydrates pinned documents / history before context building.
type HistorySource interface {
	ID() string
	Resolve(ctx context.Context, tenantID string, req v1.ChatTurnRequest) (v1.ChatTurnRequest, error)
}

type Registry struct {
	sources map[string]HistorySource
}

func NewRegistry(sources ...HistorySource) *Registry {
	r := &Registry{sources: make(map[string]HistorySource)}
	for _, s := range sources {
		if s != nil {
			r.sources[s.ID()] = s
		}
	}
	return r
}

func (r *Registry) Get(id string) (HistorySource, bool) {
	if id == "" {
		id = "inline"
	}
	s, ok := r.sources[id]
	return s, ok
}

// InlineSource uses the payload already supplied by the client.
type InlineSource struct{}

func (s *InlineSource) ID() string { return "inline" }

func (s *InlineSource) Resolve(_ context.Context, _ string, req v1.ChatTurnRequest) (v1.ChatTurnRequest, error) {
	return req, nil
}

// HashRefSource stores/retrieves large pinned resumes by SHA-256 hash in a short-TTL CacheStore (e.g. Redis).
type HashRefSource struct {
	cache gateway.CacheStore
	ttl   time.Duration
}

func NewHashRefSource(cache gateway.CacheStore, ttl time.Duration) *HashRefSource {
	if ttl <= 0 {
		ttl = time.Hour
	}
	return &HashRefSource{cache: cache, ttl: ttl}
}

func (s *HashRefSource) ID() string { return "hashref" }

func (s *HashRefSource) Resolve(ctx context.Context, tenantID string, req v1.ChatTurnRequest) (v1.ChatTurnRequest, error) {
	if req.Pinned.Resume == nil || s.cache == nil {
		return req, nil
	}

	if strings.TrimSpace(req.Pinned.Resume.Text) != "" {
		// Populate hash cache for future turns.
		sum := sha256.Sum256([]byte(req.Pinned.Resume.Text))
		hash := hex.EncodeToString(sum[:])
		_ = s.cache.Set(ctx, "hashref:"+tenantID+":"+hash, []byte(req.Pinned.Resume.Text), s.ttl)
		if req.Pinned.Resume.Hash == "" {
			req.Pinned.Resume.Hash = hash
		}
		return req, nil
	}

	if req.Pinned.Resume.Hash != "" {
		raw, hit, err := s.cache.Get(ctx, "hashref:"+tenantID+":"+req.Pinned.Resume.Hash)
		if err != nil {
			return req, fmt.Errorf("hashref cache lookup: %w", err)
		}
		if !hit {
			return req, &v1.APIError{Code: v1.ErrCodeInvalidRequest, Message: "hashref resume not found or expired; resend full text"}
		}
		req.Pinned.Resume.Text = string(raw)
	}
	return req, nil
}

// CallbackSource fetches missing history/resume from a tenant's signed callback endpoint.
type CallbackSource struct {
	client *http.Client
	signer *artifacts.Signer
	url    string
}

func NewCallbackSource(url string, signer *artifacts.Signer) *CallbackSource {
	return &CallbackSource{
		client: &http.Client{Timeout: 5 * time.Second},
		signer: signer,
		url:    url,
	}
}

func (s *CallbackSource) ID() string { return "callback" }

func (s *CallbackSource) Resolve(ctx context.Context, tenantID string, req v1.ChatTurnRequest) (v1.ChatTurnRequest, error) {
	if s.url == "" {
		return req, errors.New("callback url not configured")
	}

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodGet, s.url+"?session_tag="+req.SessionTag, nil)
	if err != nil {
		return req, err
	}
	if s.signer != nil {
		sig, _ := s.signer.Sign(map[string]string{"tenant": tenantID, "session_tag": req.SessionTag})
		httpReq.Header.Set("X-Gateway-Signature", sig)
	}

	resp, err := s.client.Do(httpReq)
	if err != nil {
		return req, fmt.Errorf("callback fetch: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return req, fmt.Errorf("callback returned status %d", resp.StatusCode)
	}

	body, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil {
		return req, err
	}

	var fetched struct {
		Messages []v1.HistoryMessage `json:"messages"`
		Resume   *v1.PinnedResume    `json:"resume"`
	}
	if err := json.Unmarshal(body, &fetched); err != nil {
		return req, err
	}
	if len(req.History.Messages) == 0 && len(fetched.Messages) > 0 {
		req.History.Messages = fetched.Messages
	}
	if req.Pinned.Resume == nil && fetched.Resume != nil {
		req.Pinned.Resume = fetched.Resume
	}
	return req, nil
}
