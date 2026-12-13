package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/thinkbuild/ai-gateway/internal/tenantcfg"
	"github.com/thinkbuild/ai-gateway/internal/workflows"
)

// PostgresRunStore implements workflows.RunStore backed by PostgreSQL (003_run_records.sql).
type PostgresRunStore struct {
	db  *sql.DB
	ttl time.Duration
}

func NewPostgresRunStore(db *sql.DB, ttl time.Duration) *PostgresRunStore {
	if ttl <= 0 {
		ttl = 72 * time.Hour
	}
	return &PostgresRunStore{db: db, ttl: ttl}
}

func (s *PostgresRunStore) Create(ctx context.Context, rec *workflows.RunRecord) error {
	_, err := s.db.ExecContext(ctx, `
		INSERT INTO run_records (id, workflow_name, tenant_id, status, created_at, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6)
	`, rec.ID, rec.Workflow, rec.TenantID, string(rec.Status), rec.CreatedAt, rec.CreatedAt.Add(s.ttl))
	return err
}

func (s *PostgresRunStore) Get(ctx context.Context, id string) (*workflows.RunRecord, bool, error) {
	var rec workflows.RunRecord
	var status string
	var resultRaw []byte
	var errMsg sql.NullString
	var startedAt, finishedAt sql.NullTime

	err := s.db.QueryRowContext(ctx, `
		SELECT id, workflow_name, tenant_id, status, result_json, error_message, created_at, started_at, finished_at
		FROM run_records
		WHERE id = $1 AND expires_at > NOW()
	`, id).Scan(&rec.ID, &rec.Workflow, &rec.TenantID, &status, &resultRaw, &errMsg, &rec.CreatedAt, &startedAt, &finishedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, err
	}

	rec.Status = workflows.RunStatus(status)
	if errMsg.Valid {
		rec.Error = errMsg.String
	}
	if startedAt.Valid {
		rec.StartedAt = &startedAt.Time
	}
	if finishedAt.Valid {
		rec.FinishedAt = &finishedAt.Time
	}
	if len(resultRaw) > 0 {
		var decoded any
		if uErr := json.Unmarshal(resultRaw, &decoded); uErr == nil {
			rec.Result = decoded
		}
	}
	return &rec, true, nil
}

func (s *PostgresRunStore) Update(ctx context.Context, rec *workflows.RunRecord) error {
	var resultRaw []byte
	if rec.Result != nil {
		b, err := json.Marshal(rec.Result)
		if err != nil {
			return err
		}
		resultRaw = b
	}
	_, err := s.db.ExecContext(ctx, `
		UPDATE run_records
		SET status = $2, result_json = $3, error_message = NULLIF($4, ''), started_at = $5, finished_at = $6
		WHERE id = $1
	`, rec.ID, string(rec.Status), resultRaw, rec.Error, rec.StartedAt, rec.FinishedAt)
	return err
}

// CleanupExpired deletes expired transient run records.
func (s *PostgresRunStore) CleanupExpired(ctx context.Context) (int64, error) {
	res, err := s.db.ExecContext(ctx, `DELETE FROM run_records WHERE expires_at <= NOW()`)
	if err != nil {
		return 0, err
	}
	return res.RowsAffected()
}

// PostgresConfigStore implements tenantcfg.ConfigStore backed by PostgreSQL (002_tenant_config.sql).
type PostgresConfigStore struct {
	db *sql.DB
}

func NewPostgresConfigStore(db *sql.DB) *PostgresConfigStore {
	return &PostgresConfigStore{db: db}
}

func (s *PostgresConfigStore) GetActive(ctx context.Context, tenantID string) (*tenantcfg.ConfigVersion, error) {
	var cv tenantcfg.ConfigVersion
	var raw []byte
	err := s.db.QueryRowContext(ctx, `
		SELECT tenant_id, version, plan, config_json, author, is_active, created_at
		FROM tenant_config_versions
		WHERE tenant_id = $1 AND is_active = TRUE
		LIMIT 1
	`, tenantID).Scan(&cv.TenantID, &cv.Version, &cv.Plan, &raw, &cv.Author, &cv.IsActive, &cv.CreatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, tenantcfg.ErrConfigNotFound
	}
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal(raw, &cv.Config); err != nil {
		return nil, fmt.Errorf("unmarshal tenant config: %w", err)
	}
	return &cv, nil
}

func (s *PostgresConfigStore) SaveVersion(ctx context.Context, tenantID, plan, author string, cfg tenantcfg.Config) (*tenantcfg.ConfigVersion, error) {
	raw, err := json.Marshal(cfg)
	if err != nil {
		return nil, err
	}

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback() }()

	if _, err := tx.ExecContext(ctx, `UPDATE tenant_config_versions SET is_active = FALSE WHERE tenant_id = $1`, tenantID); err != nil {
		return nil, err
	}

	var cv tenantcfg.ConfigVersion
	err = tx.QueryRowContext(ctx, `
		WITH next_ver AS (
			SELECT COALESCE(MAX(version), 0) + 1 AS v FROM tenant_config_versions WHERE tenant_id = $1
		)
		INSERT INTO tenant_config_versions (tenant_id, version, plan, config_json, author, is_active)
		SELECT $1, next_ver.v, $2, $3, $4, TRUE FROM next_ver
		RETURNING tenant_id, version, plan, author, is_active, created_at
	`, tenantID, plan, raw, author).Scan(&cv.TenantID, &cv.Version, &cv.Plan, &cv.Author, &cv.IsActive, &cv.CreatedAt)
	if err != nil {
		return nil, err
	}
	if err := tx.Commit(); err != nil {
		return nil, err
	}
	cv.Config = cfg
	return &cv, nil
}

func (s *PostgresConfigStore) Rollback(ctx context.Context, tenantID string, targetVersion int, author string) (*tenantcfg.ConfigVersion, error) {
	var plan string
	var raw []byte
	err := s.db.QueryRowContext(ctx, `
		SELECT plan, config_json FROM tenant_config_versions WHERE tenant_id = $1 AND version = $2
	`, tenantID, targetVersion).Scan(&plan, &raw)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, fmt.Errorf("version %d not found", targetVersion)
	}
	if err != nil {
		return nil, err
	}
	var cfg tenantcfg.Config
	if err := json.Unmarshal(raw, &cfg); err != nil {
		return nil, err
	}
	return s.SaveVersion(ctx, tenantID, plan, author, cfg)
}
