package workflows

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"sort"
	"sync"
)

// Workflow is the plug-and-play contract for all registered workflows/agents.
type Workflow interface {
	Name() string
	Execute(ctx context.Context, input json.RawMessage) (any, error)
}

// TypedWorkflow adapts a strongly-typed Run(ctx, In) (Out, error) function to Workflow.
type TypedWorkflow[In any, Out any] struct {
	name string
	run  func(ctx context.Context, in In) (Out, error)
}

// NewTypedWorkflow wraps a typed workflow function so it can be registered by name.
func NewTypedWorkflow[In any, Out any](name string, run func(ctx context.Context, in In) (Out, error)) *TypedWorkflow[In, Out] {
	return &TypedWorkflow[In, Out]{name: name, run: run}
}

func (w *TypedWorkflow[In, Out]) Name() string {
	return w.name
}

func (w *TypedWorkflow[In, Out]) Execute(ctx context.Context, raw json.RawMessage) (any, error) {
	var in In
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &in); err != nil {
			return nil, fmt.Errorf("invalid input for workflow %q: %w", w.name, err)
		}
	}
	return w.run(ctx, in)
}

// Registry stores workflows keyed by name for dynamic HTTP dispatch.
type Registry struct {
	mu        sync.RWMutex
	workflows map[string]Workflow
}

// NewRegistry creates an empty workflow Registry.
func NewRegistry() *Registry {
	return &Registry{
		workflows: make(map[string]Workflow),
	}
}

// Register adds a workflow to the registry, returning an error on duplicate or empty names.
func (r *Registry) Register(w Workflow) error {
	if w == nil || w.Name() == "" {
		return errors.New("workflow and workflow name are required")
	}
	r.mu.Lock()
	defer r.mu.Unlock()

	if _, exists := r.workflows[w.Name()]; exists {
		return fmt.Errorf("workflow %q already registered", w.Name())
	}
	r.workflows[w.Name()] = w
	return nil
}

// Get looks up a workflow by name.
func (r *Registry) Get(name string) (Workflow, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	w, ok := r.workflows[name]
	return w, ok
}

// Names returns all registered workflow names in sorted order.
func (r *Registry) Names() []string {
	r.mu.RLock()
	defer r.mu.RUnlock()
	names := make([]string, 0, len(r.workflows))
	for k := range r.workflows {
		names = append(names, k)
	}
	sort.Strings(names)
	return names
}
