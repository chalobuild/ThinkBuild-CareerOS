CREATE TABLE IF NOT EXISTS tenant_config_versions (
    tenant_id   TEXT NOT NULL,
    version     INT  NOT NULL,
    plan        TEXT NOT NULL DEFAULT 'standard',
    config_json JSONB NOT NULL,
    author      TEXT NOT NULL DEFAULT 'system',
    is_active   BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tenant_id, version)
);

CREATE INDEX IF NOT EXISTS idx_tenant_config_active
    ON tenant_config_versions (tenant_id)
    WHERE is_active = TRUE;