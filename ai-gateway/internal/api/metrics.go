package api

import (
	"fmt"
	"net/http"
	"sync/atomic"
)

// Metrics tracks lightweight Prometheus-compatible counters using lock-free atomics.
type Metrics struct {
	HTTPRequests         atomic.Int64
	WorkflowRuns         atomic.Int64
	WorkflowError        atomic.Int64
	ChatTurns            atomic.Int64
	ChatErrors           atomic.Int64
	VerificationFailures atomic.Int64
	DegradedEvents       atomic.Int64
	WebhookDeliveries    atomic.Int64
}

// Middleware increments HTTPRequests on every request.
func (m *Metrics) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		m.HTTPRequests.Add(1)
		next.ServeHTTP(w, r)
	})
}

// Handler serves Prometheus text exposition format at GET /metrics.
func (m *Metrics) Handler() http.HandlerFunc {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
		fmt.Fprintf(w, "# TYPE ai_gateway_http_requests_total counter\nai_gateway_http_requests_total %d\n", m.HTTPRequests.Load())
		fmt.Fprintf(w, "# TYPE ai_gateway_workflow_runs_total counter\nai_gateway_workflow_runs_total %d\n", m.WorkflowRuns.Load())
		fmt.Fprintf(w, "# TYPE ai_gateway_workflow_errors_total counter\nai_gateway_workflow_errors_total %d\n", m.WorkflowError.Load())
		fmt.Fprintf(w, "# TYPE ai_gateway_chat_turns_total counter\nai_gateway_chat_turns_total %d\n", m.ChatTurns.Load())
		fmt.Fprintf(w, "# TYPE ai_gateway_chat_turn_errors_total counter\nai_gateway_chat_turn_errors_total %d\n", m.ChatErrors.Load())
		fmt.Fprintf(w, "# TYPE ai_gateway_verification_failures_total counter\nai_gateway_verification_failures_total %d\n", m.VerificationFailures.Load())
		fmt.Fprintf(w, "# TYPE ai_gateway_degraded_total counter\nai_gateway_degraded_total %d\n", m.DegradedEvents.Load())
		fmt.Fprintf(w, "# TYPE ai_gateway_webhook_deliveries_total counter\nai_gateway_webhook_deliveries_total %d\n", m.WebhookDeliveries.Load())
	}
}
