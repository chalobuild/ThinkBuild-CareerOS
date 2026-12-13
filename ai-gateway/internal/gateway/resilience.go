package gateway

import (
	"context"
	"errors"
	"log/slog"
	"math/rand/v2"
	"sync"
	"time"
)

// ErrCircuitOpen is returned immediately when a provider's circuit breaker is open.
var ErrCircuitOpen = errors.New("circuit breaker is open")

// RetryProvider retries transient failures using exponential backoff with full jitter.
type RetryProvider struct {
	next        Provider
	maxAttempts int
	baseDelay   time.Duration
}

// WithRetry wraps a Provider with retry logic (at least 1 attempt).
func WithRetry(next Provider, maxAttempts int, baseDelay time.Duration) *RetryProvider {
	if maxAttempts < 1 {
		maxAttempts = 1
	}
	if baseDelay <= 0 {
		baseDelay = 200 * time.Millisecond
	}
	return &RetryProvider{
		next:        next,
		maxAttempts: maxAttempts,
		baseDelay:   baseDelay,
	}
}

func (r *RetryProvider) Generate(ctx context.Context, req GenerateRequest) (GenerateResponse, error) {
	var lastErr error
	for attempt := 0; attempt < r.maxAttempts; attempt++ {
		if attempt > 0 {
			maxWait := r.baseDelay << (attempt - 1) // base * 2^(attempt-1)
			jittered := time.Duration(rand.Int64N(int64(maxWait) + 1))

			// Use select so a cancelled/timed-out request wakes up immediately instead of sleeping.
			select {
			case <-ctx.Done():
				return GenerateResponse{}, ctx.Err()
			case <-time.After(jittered):
			}
		}

		resp, err := r.next.Generate(ctx, req)
		if err == nil {
			return resp, nil
		}
		lastErr = err

		if !IsRetryable(err) {
			return GenerateResponse{}, err
		}
	}
	return GenerateResponse{}, lastErr
}

// GenerateStream retries only pre-first-token failures (before any chunk is sent).
func (r *RetryProvider) GenerateStream(ctx context.Context, req GenerateRequest) (<-chan StreamChunk, error) {
	sp, ok := r.next.(StreamProvider)
	if !ok {
		return nil, errors.New("provider does not support streaming")
	}

	var lastErr error
	for attempt := 0; attempt < r.maxAttempts; attempt++ {
		if attempt > 0 {
			maxWait := r.baseDelay << (attempt - 1)
			jittered := time.Duration(rand.Int64N(int64(maxWait) + 1))
			select {
			case <-ctx.Done():
				return nil, ctx.Err()
			case <-time.After(jittered):
			}
		}

		ch, err := sp.GenerateStream(ctx, req)
		if err == nil {
			return ch, nil
		}
		lastErr = err
		if !IsRetryable(err) {
			return nil, err
		}
	}
	return nil, lastErr
}

type breakerState int

const (
	stateClosed breakerState = iota
	stateOpen
	stateHalfOpen
)

// CircuitBreakerProvider trips open after consecutive failures to fail fast during outages.
type CircuitBreakerProvider struct {
	next      Provider
	threshold int
	cooldown  time.Duration
	now       func() time.Time

	mu        sync.Mutex
	state     breakerState
	failures  int
	openUntil time.Time
}

// WithCircuitBreaker wraps a Provider with a thread-safe 3-state circuit breaker.
func WithCircuitBreaker(next Provider, threshold int, cooldown time.Duration) *CircuitBreakerProvider {
	if threshold < 1 {
		threshold = 5
	}
	if cooldown <= 0 {
		cooldown = 30 * time.Second
	}
	return &CircuitBreakerProvider{
		next:      next,
		threshold: threshold,
		cooldown:  cooldown,
		now:       time.Now,
		state:     stateClosed,
	}
}

func (cb *CircuitBreakerProvider) Generate(ctx context.Context, req GenerateRequest) (GenerateResponse, error) {
	cb.mu.Lock()
	if cb.state == stateOpen {
		if cb.now().Before(cb.openUntil) {
			cb.mu.Unlock()
			return GenerateResponse{}, ErrCircuitOpen
		}
		// Cooldown elapsed: allow a single probe request.
		cb.state = stateHalfOpen
	}
	cb.mu.Unlock()

	resp, err := cb.next.Generate(ctx, req)

	cb.mu.Lock()
	defer cb.mu.Unlock()

	if err == nil {
		cb.failures = 0
		cb.state = stateClosed
		return resp, nil
	}

	// Don't trip the circuit on caller cancellation.
	if errors.Is(err, context.Canceled) {
		return GenerateResponse{}, err
	}

	cb.failures++
	if cb.state == stateHalfOpen || cb.failures >= cb.threshold {
		cb.state = stateOpen
		cb.openUntil = cb.now().Add(cb.cooldown)
	}
	return GenerateResponse{}, err
}

// GenerateStream checks the circuit breaker before opening an upstream stream.
func (cb *CircuitBreakerProvider) GenerateStream(ctx context.Context, req GenerateRequest) (<-chan StreamChunk, error) {
	sp, ok := cb.next.(StreamProvider)
	if !ok {
		return nil, errors.New("provider does not support streaming")
	}

	cb.mu.Lock()
	if cb.state == stateOpen {
		if cb.now().Before(cb.openUntil) {
			cb.mu.Unlock()
			return nil, ErrCircuitOpen
		}
		cb.state = stateHalfOpen
	}
	cb.mu.Unlock()

	ch, err := sp.GenerateStream(ctx, req)

	cb.mu.Lock()
	defer cb.mu.Unlock()

	if err == nil {
		cb.failures = 0
		cb.state = stateClosed
		return ch, nil
	}
	if !errors.Is(err, context.Canceled) {
		cb.failures++
		if cb.state == stateHalfOpen || cb.failures >= cb.threshold {
			cb.state = stateOpen
			cb.openUntil = cb.now().Add(cb.cooldown)
		}
	}
	return nil, err
}

// FallbackProvider tries providers in order until one succeeds.
type FallbackProvider struct {
	providers []Provider
}

// NewFallbackProvider constructs a fallback chain (e.g., Gemini -> GCP Model Garden).
func NewFallbackProvider(providers ...Provider) *FallbackProvider {
	filtered := make([]Provider, 0, len(providers))
	for _, p := range providers {
		if p != nil {
			filtered = append(filtered, p)
		}
	}
	return &FallbackProvider{providers: filtered}
}

func (f *FallbackProvider) Generate(ctx context.Context, req GenerateRequest) (GenerateResponse, error) {
	if len(f.providers) == 0 {
		return GenerateResponse{}, errors.New("no providers configured")
	}

	errs := make([]error, 0, len(f.providers))
	for i, p := range f.providers {
		resp, err := p.Generate(ctx, req)
		if err == nil {
			return resp, nil
		}
		errs = append(errs, err)

		if i < len(f.providers)-1 {
			slog.Warn("provider failed, trying fallback", "index", i, "error", err)
		}
	}
	return GenerateResponse{}, errors.Join(errs...)
}

// GenerateStream fails over between streaming providers only before the first token is sent.
func (f *FallbackProvider) GenerateStream(ctx context.Context, req GenerateRequest) (<-chan StreamChunk, error) {
	if len(f.providers) == 0 {
		return nil, errors.New("no providers configured")
	}

	var errs []error
	for i, p := range f.providers {
		sp, ok := p.(StreamProvider)
		if !ok {
			continue
		}
		ch, err := sp.GenerateStream(ctx, req)
		if err == nil {
			return ch, nil
		}
		errs = append(errs, err)
		if i < len(f.providers)-1 {
			slog.Warn("stream provider failed before first token, trying fallback", "index", i, "error", err)
		}
	}
	if len(errs) == 0 {
		return nil, errors.New("no streaming-capable providers configured")
	}
	return nil, errors.Join(errs...)
}
