package workflows

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"sync"
	"time"
)

// RunStatus represents the lifecycle state of an async workflow run.
type RunStatus string

const (
	StatusQueued    RunStatus = "queued"
	StatusRunning   RunStatus = "running"
	StatusCompleted RunStatus = "completed"
	StatusFailed    RunStatus = "failed"
)

// ErrQueueFull is returned when the worker queue is saturated (load shedding -> 429).
var ErrQueueFull = errors.New("workflow queue is full")

// RunRecord stores the state and result of a workflow execution.
type RunRecord struct {
	ID         string          `json:"id"`
	Workflow   string          `json:"workflow"`
	TenantID   string          `json:"tenant_id"`
	Status     RunStatus       `json:"status"`
	Input      json.RawMessage `json:"-"`
	Result     any             `json:"result,omitempty"`
	Error      string          `json:"error,omitempty"`
	CreatedAt  time.Time       `json:"created_at"`
	StartedAt  *time.Time      `json:"started_at,omitempty"`
	FinishedAt *time.Time      `json:"finished_at,omitempty"`
}

// RunEvent is streamed over SSE to subscribers watching a run.
type RunEvent struct {
	RunID     string    `json:"run_id"`
	Status    RunStatus `json:"status"`
	Message   string    `json:"message"`
	Timestamp time.Time `json:"timestamp"`
}

// RunStore abstracts persistence for workflow runs (in-memory locally, Postgres in prod).
type RunStore interface {
	Create(ctx context.Context, rec *RunRecord) error
	Get(ctx context.Context, id string) (*RunRecord, bool, error)
	Update(ctx context.Context, rec *RunRecord) error
}

// MemoryRunStore is a thread-safe in-memory RunStore for local dev and tests.
type MemoryRunStore struct {
	mu   sync.RWMutex
	runs map[string]*RunRecord
}

func NewMemoryRunStore() *MemoryRunStore {
	return &MemoryRunStore{runs: make(map[string]*RunRecord)}
}

func (s *MemoryRunStore) Create(_ context.Context, rec *RunRecord) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	cp := *rec
	s.runs[rec.ID] = &cp
	return nil
}

func (s *MemoryRunStore) Get(_ context.Context, id string) (*RunRecord, bool, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	rec, ok := s.runs[id]
	if !ok {
		return nil, false, nil
	}
	cp := *rec
	return &cp, true, nil
}

func (s *MemoryRunStore) Update(_ context.Context, rec *RunRecord) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	cp := *rec
	s.runs[rec.ID] = &cp
	return nil
}

// Runner executes registered workflows asynchronously using a bounded worker pool.
type Runner struct {
	registry *Registry
	store    RunStore
	jobs     chan string
	wg       sync.WaitGroup

	subMu       sync.RWMutex
	subscribers map[string][]chan RunEvent
}

// NewRunner starts `workers` background goroutines reading from a bounded queue of `queueSize`.
func NewRunner(registry *Registry, store RunStore, workers, queueSize int) *Runner {
	if workers < 1 {
		workers = 2
	}
	if queueSize < 1 {
		queueSize = 64
	}
	r := &Runner{
		registry:    registry,
		store:       store,
		jobs:        make(chan string, queueSize),
		subscribers: make(map[string][]chan RunEvent),
	}

	for i := 0; i < workers; i++ {
		r.wg.Add(1)
		go r.worker()
	}
	return r
}

func (r *Runner) worker() {
	defer r.wg.Done()
	for runID := range r.jobs {
		r.executeRun(runID)
	}
}

func (r *Runner) executeRun(runID string) {
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()

	rec, ok, err := r.store.Get(ctx, runID)
	if err != nil || !ok {
		return
	}

	now := time.Now().UTC()
	rec.Status = StatusRunning
	rec.StartedAt = &now
	_ = r.store.Update(ctx, rec)
	r.publish(RunEvent{RunID: runID, Status: StatusRunning, Message: "workflow started", Timestamp: now})

	wf, exists := r.registry.Get(rec.Workflow)
	if !exists {
		fin := time.Now().UTC()
		rec.Status = StatusFailed
		rec.Error = fmt.Sprintf("unknown workflow %q", rec.Workflow)
		rec.FinishedAt = &fin
		_ = r.store.Update(ctx, rec)
		r.publish(RunEvent{RunID: runID, Status: StatusFailed, Message: rec.Error, Timestamp: fin})
		return
	}

	out, runErr := wf.Execute(ctx, rec.Input)
	fin := time.Now().UTC()
	rec.FinishedAt = &fin

	if runErr != nil {
		rec.Status = StatusFailed
		rec.Error = runErr.Error()
		_ = r.store.Update(ctx, rec)
		r.publish(RunEvent{RunID: runID, Status: StatusFailed, Message: rec.Error, Timestamp: fin})
		return
	}

	rec.Status = StatusCompleted
	rec.Result = out
	_ = r.store.Update(ctx, rec)
	r.publish(RunEvent{RunID: runID, Status: StatusCompleted, Message: "workflow completed", Timestamp: fin})
}

// Enqueue creates a RunRecord and submits it to the worker pool without blocking.
func (r *Runner) Enqueue(ctx context.Context, workflowName, tenantID string, input json.RawMessage) (*RunRecord, error) {
	if _, ok := r.registry.Get(workflowName); !ok {
		return nil, fmt.Errorf("unknown workflow %q", workflowName)
	}

	rec := &RunRecord{
		ID:        newRunID(),
		Workflow:  workflowName,
		TenantID:  tenantID,
		Status:    StatusQueued,
		Input:     input,
		CreatedAt: time.Now().UTC(),
	}
	if err := r.store.Create(ctx, rec); err != nil {
		return nil, err
	}

	// Non-blocking send: shed load immediately if the queue is full.
	select {
	case r.jobs <- rec.ID:
		r.publish(RunEvent{RunID: rec.ID, Status: StatusQueued, Message: "run queued", Timestamp: rec.CreatedAt})
		return rec, nil
	default:
		fin := time.Now().UTC()
		rec.Status = StatusFailed
		rec.Error = ErrQueueFull.Error()
		rec.FinishedAt = &fin
		_ = r.store.Update(ctx, rec)
		return nil, ErrQueueFull
	}
}

// Get returns the current state of a run.
func (r *Runner) Get(ctx context.Context, id string) (*RunRecord, bool, error) {
	return r.store.Get(ctx, id)
}

// Subscribe returns a buffered channel of RunEvents for SSE streaming and an unsubscribe func.
func (r *Runner) Subscribe(runID string) (<-chan RunEvent, func()) {
	ch := make(chan RunEvent, 8)
	r.subMu.Lock()
	r.subscribers[runID] = append(r.subscribers[runID], ch)
	r.subMu.Unlock()

	unsub := func() {
		r.subMu.Lock()
		defer r.subMu.Unlock()
		subs := r.subscribers[runID]
		for i, s := range subs {
			if s == ch {
				r.subscribers[runID] = append(subs[:i], subs[i+1:]...)
				close(ch)
				break
			}
		}
		if len(r.subscribers[runID]) == 0 {
			delete(r.subscribers, runID)
		}
	}
	return ch, unsub
}

func (r *Runner) publish(ev RunEvent) {
	r.subMu.RLock()
	defer r.subMu.RUnlock()
	for _, ch := range r.subscribers[ev.RunID] {
		select {
		case ch <- ev:
		default:
			// Drop if slow subscriber buffer is full so workers never block.
		}
	}
}

// Shutdown closes the job channel and waits for all in-flight workers to finish.
func (r *Runner) Shutdown() {
	close(r.jobs)
	r.wg.Wait()
}

func newRunID() string {
	var b [12]byte
	_, _ = rand.Read(b[:])
	return "run_" + hex.EncodeToString(b[:])
}
