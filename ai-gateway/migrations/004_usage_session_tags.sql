-- Usage events with opaque session/user tags and config version (no content stored)

CREATE TABLE IF NOT EXISTS usage_events (
    id             BIGSERIAL PRIMARY KEY,
    tenant_id      TEXT NOT NULL,
    session_tag    TEXT,
    user_tag       TEXT,
    provider       TEXT NOT NULL,
    model          TEXT NOT NULL,
    tokens_in      INT  NOT NULL DEFAULT 0,
    tokens_out     INT  NOT NULL DEFAULT 0,
    cost_usd       NUMERIC(12, 6) NOT NULL DEFAULT 0,
    config_version INT  NOT NULL DEFAULT 0,
    degraded       TEXT[] NOT NULL DEFAULT '{}',
    cache_hit      BOOLEAN NOT NULL DEFAULT FALSE,
    latency_ms     INT  NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_usage_events_tenant_created
    ON usage_events (tenant_id, created_at DESC);
