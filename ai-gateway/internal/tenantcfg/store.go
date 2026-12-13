package tenantcfg

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"
)

type ConfigVersion struct {
	TenantID  string    `json:"tenant_id"`
	Version   int       `json:"version"`
	Plan      string    `json:"plan"`
	Config    Config    `json:"config"`
	Author    string    `json:"author"`
	IsActive  bool      `json:"is_active"`
	CreatedAt time.Time `json:"created_at"`
}

// ConfigStore persists versioned tenant configs (MemoryStore in tests, Postgres in prod).
type ConfigStore interface {
	GetActive(ctx context.Context, tenantID string) (*ConfigVersion, error)
	SaveVersion(ctx context.Context, tenantID, plan, author string, cfg Config) (*ConfigVersion, error)
	Rollback(ctx context.Context, tenantID string, targetVersion int, author string) (*ConfigVersion, error)
}

type MemoryConfigStore struct {
	mu       sync.RWMutex
	versions map[string][]ConfigVersion
}

func NewMemoryConfigStore() *MemoryConfigStore {
	return &MemoryConfigStore{versions: make(map[string][]ConfigVersion)}
}

func (s *MemoryConfigStore) GetActive(_ context.Context, tenantID string) (*ConfigVersion, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, v := range s.versions[tenantID] {
		if v.IsActive {
			cp := v
			return &cp, nil
		}
	}
	return nil, ErrConfigNotFound
}

func (s *MemoryConfigStore) SaveVersion(_ context.Context, tenantID, plan, author string, cfg Config) (*ConfigVersion, error) {
	// Validate merged with global defaults before activating.
	merged := mergeConfig(DefaultGlobal(), PlanProfile(plan))
	merged = mergeConfig(merged, cfg)
	if err := merged.Validate(); err != nil {
		return nil, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	list := s.versions[tenantID]
	for i := range list {
		list[i].IsActive = false
	}
	ver := ConfigVersion{
		TenantID:  tenantID,
		Version:   len(list) + 1,
		Plan:      plan,
		Config:    cfg,
		Author:    author,
		IsActive:  true,
		CreatedAt: time.Now().UTC(),
	}
	s.versions[tenantID] = append(list, ver)
	return &ver, nil
}

func (s *MemoryConfigStore) Rollback(_ context.Context, tenantID string, targetVersion int, author string) (*ConfigVersion, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	list := s.versions[tenantID]
	var found *ConfigVersion
	for i := range list {
		if list[i].Version == targetVersion {
			cp := list[i]
			found = &cp
		}
		list[i].IsActive = false
	}
	if found == nil {
		return nil, fmt.Errorf("version %d not found", targetVersion)
	}

	ver := ConfigVersion{
		TenantID:  tenantID,
		Version:   len(list) + 1,
		Plan:      found.Plan,
		Config:    found.Config,
		Author:    author,
		IsActive:  true,
		CreatedAt: time.Now().UTC(),
	}
	s.versions[tenantID] = append(list, ver)
	return &ver, nil
}

// Resolver caches active tenant configs with a TTL and falls back to last-known-good on store errors.
type Resolver struct {
	store      ConfigStore
	ttl        time.Duration
	killSwitch map[string]bool
	mu         sync.RWMutex
	cache      map[string]cachedEntry
}

type cachedEntry struct {
	cv        *ConfigVersion
	expiresAt time.Time
}

func NewResolver(store ConfigStore, ttl time.Duration, globalKillSwitches map[string]bool) *Resolver {
	if ttl <= 0 {
		ttl = 30 * time.Second
	}
	return &Resolver{
		store:      store,
		ttl:        ttl,
		killSwitch: globalKillSwitches,
		cache:      make(map[string]cachedEntry),
	}
}

func (r *Resolver) ResolveForTenant(ctx context.Context, tenantID string, overrides map[string]any) (ResolvedConfig, error) {
	global := DefaultGlobal()

	r.mu.RLock()
	entry, hasCached := r.cache[tenantID]
	r.mu.RUnlock()

	var cv *ConfigVersion
	stale := false

	if hasCached && time.Now().Before(entry.expiresAt) {
		cv = entry.cv
	} else if r.store != nil {
		loaded, err := r.store.GetActive(ctx, tenantID)
		if err == nil {
			cv = loaded
			r.mu.Lock()
			r.cache[tenantID] = cachedEntry{cv: loaded, expiresAt: time.Now().Add(r.ttl)}
			r.mu.Unlock()
		} else if !errors.Is(err, ErrConfigNotFound) && hasCached {
			// Store unreachable -> last-known-good fallback.
			cv = entry.cv
			stale = true
		}
	}

	var planCfg, tenantCfg Config
	verNum := 0
	planName := "default"
	if cv != nil {
		planCfg = PlanProfile(cv.Plan)
		tenantCfg = cv.Config
		verNum = cv.Version
		planName = cv.Plan
	}

	resolved, err := Resolve(global, planCfg, tenantCfg, overrides)
	if err != nil {
		return ResolvedConfig{}, err
	}

	// Apply global kill switches last so they always win.
	for feat, disabled := range r.killSwitch {
		if disabled {
			resolved.Features[feat] = false
		}
	}

	return ResolvedConfig{Config: resolved, Version: verNum, Plan: planName, Stale: stale}, nil
}
