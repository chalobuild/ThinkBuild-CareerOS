package workflows

import (
	"context"
	"encoding/json"
	"errors"
	"testing"
	"time"
)

func TestRunnerAsyncLifecycle(t *testing.T) {
	reg := NewRegistry()
	_ = reg.Register(NewTypedWorkflow("slow-echo", func(_ context.Context, in map[string]string) (map[string]string, error) {
		time.Sleep(15 * time.Millisecond)
		return in, nil
	}))

	runner := NewRunner(reg, NewMemoryRunStore(), 2, 8)
	defer runner.Shutdown()

	rec, err := runner.Enqueue(context.Background(), "slow-echo", "careeros", json.RawMessage(`{"msg":"hi"}`))
	if err != nil {
		t.Fatalf("Enqueue failed: %v", err)
	}

	evCh, unsub := runner.Subscribe(rec.ID)
	defer unsub()

	// Poll until completed (bounded wait).
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		got, ok, _ := runner.Get(context.Background(), rec.ID)
		if ok && got.Status == StatusCompleted {
			return
		}
		select {
		case <-evCh:
		case <-time.After(10 * time.Millisecond):
		}
	}
	t.Fatal("timed out waiting for async run to complete")
}

func TestRunnerLoadShedding(t *testing.T) {
	gate := make(chan struct{})
	reg := NewRegistry()
	_ = reg.Register(NewTypedWorkflow("blocked", func(_ context.Context, _ struct{}) (string, error) {
		<-gate
		return "done", nil
	}))

	// 1 worker, queue size 1 -> 1st runs, 2nd sits in queue, 3rd must return ErrQueueFull.
	runner := NewRunner(reg, NewMemoryRunStore(), 1, 1)
	defer func() {
		close(gate)
		runner.Shutdown()
	}()

	if _, err := runner.Enqueue(context.Background(), "blocked", "t1", nil); err != nil {
		t.Fatalf("1st enqueue failed: %v", err)
	}
	time.Sleep(10 * time.Millisecond) // allow worker to pick up 1st job

	if _, err := runner.Enqueue(context.Background(), "blocked", "t1", nil); err != nil {
		t.Fatalf("2nd enqueue failed: %v", err)
	}

	if _, err := runner.Enqueue(context.Background(), "blocked", "t1", nil); !errors.Is(err, ErrQueueFull) {
		t.Fatalf("expected ErrQueueFull on 3rd enqueue, got %v", err)
	}
}
