CREATE TABLE IF NOT EXISTS sessions(
    id  UUID PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    workflow_name TEXT,
    status TEXT NOT NULL DEFAULT 'active'
)