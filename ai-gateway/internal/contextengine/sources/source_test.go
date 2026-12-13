package sources

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
)

type memCache struct {
	data map[string][]byte
}

func (m *memCache) Get(_ context.Context, k string) ([]byte, bool, error) {
	v, ok := m.data[k]
	return v, ok, nil
}

func (m *memCache) Set(_ context.Context, k string, v []byte, _ time.Duration) error {
	m.data[k] = v
	return nil
}

func TestHashRefAndCallbackSources(t *testing.T) {
	t.Run("hashref caches on first turn and hydrates on second", func(t *testing.T) {
		src := NewHashRefSource(&memCache{data: make(map[string][]byte)}, time.Hour)

		first, err := src.Resolve(context.Background(), "t1", v1.ChatTurnRequest{
			Pinned: v1.PinnedState{Resume: &v1.PinnedResume{VersionID: "v1", Text: "Alice Go Developer"}},
		})
		if err != nil || first.Pinned.Resume.Hash == "" {
			t.Fatalf("expected hash to be populated, got %+v err=%v", first.Pinned.Resume, err)
		}

		// Turn 2 sends hash only
		second, err := src.Resolve(context.Background(), "t1", v1.ChatTurnRequest{
			Pinned: v1.PinnedState{Resume: &v1.PinnedResume{VersionID: "v1", Hash: first.Pinned.Resume.Hash}},
		})
		if err != nil || second.Pinned.Resume.Text != "Alice Go Developer" {
			t.Fatalf("expected hydrated text, got %+v err=%v", second.Pinned.Resume, err)
		}

		// Tenant isolation: t2 cannot read t1's hash
		if _, err := src.Resolve(context.Background(), "t2", v1.ChatTurnRequest{
			Pinned: v1.PinnedState{Resume: &v1.PinnedResume{VersionID: "v1", Hash: first.Pinned.Resume.Hash}},
		}); err == nil {
			t.Fatal("expected cross-tenant hashref lookup to fail")
		}
	})

	t.Run("callback fetches history from client endpoint", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			_ = json.NewEncoder(w).Encode(map[string]any{
				"messages": []v1.HistoryMessage{{Seq: 1, Role: "user", Content: "From callback"}},
			})
		}))
		defer srv.Close()

		cb := NewCallbackSource(srv.URL, nil)
		out, err := cb.Resolve(context.Background(), "t1", v1.ChatTurnRequest{SessionTag: "s1"})
		if err != nil || len(out.History.Messages) != 1 || out.History.Messages[0].Content != "From callback" {
			t.Fatalf("unexpected callback result: %+v err=%v", out.History, err)
		}
	})
}
