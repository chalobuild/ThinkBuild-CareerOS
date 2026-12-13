-- Short-TTL transient run records and webhook dead-letter queue (Phase 8)

CREATE TABLE IF NOT EXISTS run_records (
    id            TEXT PRIMARY KEY,
    workflow_name TEXT NOT NULL,
    tenant_id     TEXT NOT NULL,
    session_tag   TEXT,
    status        TEXT NOT NULL,
    result_json   JSONB,
    error_message TEXT,
    started_at    TIMESTAMPTZ,
    finished_at   TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at    TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '72 hours')
);

CREATE INDEX IF NOT EXISTS idx_run_records_expires ON run_records (expires_at);

CREATE TABLE IF NOT EXISTS webhook_dlq (
    id          BIGSERIAL PRIMARY KEY,
    tenant_id   TEXT NOT NULL,
    target_url  TEXT NOT NULL,
    payload     JSONB NOT NULL,
    last_error  TEXT NOT NULL,
    attempts    INT  NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
