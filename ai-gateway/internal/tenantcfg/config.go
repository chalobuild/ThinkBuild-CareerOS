package tenantcfg

import (
	"errors"
	"fmt"
	"maps"
)

type Config struct {
	AdapterID            string          `json:"adapter_id"`
	UnknownFieldPolicy   string          `json:"unknown_field_policy"`
	MaxContextTokens     int             `json:"max_context_tokens"`
	RecentWindowMessages int             `json:"recent_window_messages"`
	MaxMessageChars      int             `json:"max_message_chars"`
	ChatModel            string          `json:"chat_model"`
	SummaryModel         string          `json:"summary_model"`
	MaxTemperature       float64         `json:"max_temperature"`
	RPM                  int             `json:"rpm"`
	StreamingEnabled     *bool           `json:"streaming_enabled,omitempty"`
	Features             map[string]bool `json:"features,omitempty"`
}

func boolPtr(b bool) *bool { return &b }

func DefaultGlobal() Config {
	return Config{
		AdapterID:            "native-v1",
		UnknownFieldPolicy:   "reject",
		MaxContextTokens:     12000,
		RecentWindowMessages: 12,
		MaxMessageChars:      8000,
		ChatModel:            "gemini-3.8-flash",
		SummaryModel:         "gemini-3.5-flash-lite",
		MaxTemperature:       0.7,
		RPM:                  60,
		StreamingEnabled:     boolPtr(true),
		Features: map[string]bool{
			"chat":      true,
			"summarize": true,
			"verify":    true,
		},
	}
}

func PlanProfile(plan string) Config {
	switch plan {
	case "free":
		return Config{MaxContextTokens: 4000, RecentWindowMessages: 6, RPM: 20}
	case "enterprise":
		return Config{MaxContextTokens: 32000, RecentWindowMessages: 24, RPM: 300}
	default:
		return Config{}
	}
}

func (c Config) Validate() error {
	if c.MaxContextTokens < 1000 || c.MaxContextTokens > 128000 {
		return fmt.Errorf("max_context_tokens %d out of bounds [1000, 128000]", c.MaxContextTokens)
	}
	if c.RecentWindowMessages < 1 || c.RecentWindowMessages > 100 {
		return fmt.Errorf("recent_window_messages %d out of bounds [1, 100]", c.RecentWindowMessages)
	}
	if c.MaxMessageChars < 100 || c.MaxMessageChars > 50000 {
		return fmt.Errorf("max_message_chars %d out of bounds [100, 50000]", c.MaxMessageChars)
	}
	if c.MaxTemperature < 0 || c.MaxTemperature > 1.0 {
		return fmt.Errorf("max_temperature %.2f out of bounds [0, 1]", c.MaxTemperature)
	}
	if c.RPM < 1 || c.RPM > 10000 {
		return fmt.Errorf("rpm %d out of bounds [1, 10000]", c.RPM)
	}
	switch c.UnknownFieldPolicy {
	case "ignore", "warn", "reject":
	default:
		return fmt.Errorf("invalid unknown_field_policy %q", c.UnknownFieldPolicy)
	}
	return nil
}

func mergeConfig(base, overlay Config) Config {
	out := base
	if overlay.AdapterID != "" {
		out.AdapterID = overlay.AdapterID
	}
	if overlay.UnknownFieldPolicy != "" {
		out.UnknownFieldPolicy = overlay.UnknownFieldPolicy
	}
	if overlay.MaxContextTokens != 0 {
		out.MaxContextTokens = overlay.MaxContextTokens
	}
	if overlay.RecentWindowMessages != 0 {
		out.RecentWindowMessages = overlay.RecentWindowMessages
	}
	if overlay.MaxMessageChars != 0 {
		out.MaxMessageChars = overlay.MaxMessageChars
	}
	if overlay.ChatModel != "" {
		out.ChatModel = overlay.ChatModel
	}
	if overlay.SummaryModel != "" {
		out.SummaryModel = overlay.SummaryModel
	}
	if overlay.MaxTemperature != 0 {
		out.MaxTemperature = overlay.MaxTemperature
	}
	if overlay.RPM != 0 {
		out.RPM = overlay.RPM
	}
	if overlay.StreamingEnabled != nil {
		out.StreamingEnabled = overlay.StreamingEnabled
	}
	if len(overlay.Features) > 0 {
		merged := maps.Clone(out.Features)
		if merged == nil {
			merged = make(map[string]bool)
		}
		maps.Copy(merged, overlay.Features)
		out.Features = merged
	}
	return out
}

type ResolvedConfig struct {
	Config  Config
	Version int
	Plan    string
	Stale   bool
}

func Resolve(global, planCfg, tenantCfg Config, overrides map[string]any) (Config, error) {
	cfg := mergeConfig(global, planCfg)
	cfg = mergeConfig(cfg, tenantCfg)

	if err := cfg.Validate(); err != nil {
		return Config{}, fmt.Errorf("invalid merged config: %w", err)
	}

	// Per-request overrides can only tighten limits, never exceed tenant maxes.
	if v, ok := overrides["max_context_tokens"].(int); ok && v > 0 && v < cfg.MaxContextTokens {
		if v >= 1000 {
			cfg.MaxContextTokens = v
		}
	}
	if v, ok := overrides["recent_window_messages"].(int); ok && v > 0 && v < cfg.RecentWindowMessages {
		cfg.RecentWindowMessages = v
	}
	if v, ok := overrides["max_temperature"].(float64); ok && v >= 0 && v < cfg.MaxTemperature {
		cfg.MaxTemperature = v
	}
	return cfg, nil
}

var ErrConfigNotFound = errors.New("tenant config not found")
