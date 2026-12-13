package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/thinkbuild/ai-gateway/internal/api"
	"github.com/thinkbuild/ai-gateway/internal/gateway"
	"github.com/thinkbuild/ai-gateway/internal/workflows"
)

type fakeProvider struct {
	resp gateway.GenerateResponse
	err  error
}

func (f *fakeProvider) Generate(ctx context.Context, req gateway.GenerateRequest) (gateway.GenerateResponse, error) {
	return f.resp, f.err
}

type fakeFetcher struct {
	content string
}

func (f *fakeFetcher) Fetch(_ context.Context, _ string) (io.ReadCloser, error) {
	return io.NopCloser(strings.NewReader(f.content)), nil
}

func TestHealthzAndReadyz(t *testing.T) {
	var ready atomic.Bool
	ready.Store(true)
	handler := newMux(nil, workflows.NewRegistry(), nil, nil, nil, nil, nil, nil, &ready, nil, nil)

	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected /healthz 200, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodGet, "/readyz", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected /readyz 200, got %d", rec.Code)
	}

	ready.Store(false)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected /readyz 503 when shutting down, got %d", rec.Code)
	}
}

func TestGenerate(t *testing.T) {
	fake := &fakeProvider{
		resp: gateway.GenerateResponse{
			Text:      "Go interfaces are satisfied implicitly.",
			Model:     "gemini-3.8-flash",
			TokensIn:  10,
			TokensOut: 8,
		},
	}

	body := strings.NewReader(`{"prompt": "Explain Go interfaces"}`)
	req := httptest.NewRequest(http.MethodPost, "/v1/generate", body)
	rec := httptest.NewRecorder()

	newMux(fake, workflows.NewRegistry(), nil, nil, nil, nil, nil, nil, nil, nil, nil).ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d: %s", rec.Code, rec.Body.String())
	}

	var got generateHTTPResponse
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatalf("failed to decode JSON: %v", err)
	}
	if got.Text != fake.resp.Text || got.TokensOut != 8 {
		t.Fatalf("unexpected response: %+v", got)
	}
}

func TestResumeReviewerAsyncRunAndMetrics(t *testing.T) {
	fakeLLM := &fakeProvider{
		resp: gateway.GenerateResponse{
			Text:      `{"bullet_quality_score":84,"clarity_score":80,"strengths":["Quantified impact"],"improvements":["Add cloud skills"],"summary":"Solid student resume."}`,
			Model:     "gemini-3.8-flash",
			TokensIn:  120,
			TokensOut: 45,
		},
	}
	fakeFiles := &fakeFetcher{
		content: "Alice\nalice@example.edu\nEducation: B.Tech\nExperience: Go Intern\nProjects: Gateway\nSkills: Go",
	}
	reviewer := workflows.NewReviewer(fakeLLM, fakeFiles)
	reg := workflows.NewRegistry()
	_ = reg.Register(workflows.NewTypedWorkflow("resume-reviewer", reviewer.Run))

	runner := workflows.NewRunner(reg, workflows.NewMemoryRunStore(), 2, 10)
	defer runner.Shutdown()
	metrics := &api.Metrics{}

	handler := newMux(fakeLLM, reg, runner, nil, nil, nil, nil, metrics, nil, nil, nil)

	// 1. Submit async run -> 202 Accepted
	body := strings.NewReader(`{"resume_uri": "sample_resume.txt", "job_description": "Go developer"}`)
	req := httptest.NewRequest(http.MethodPost, "/v1/workflows/resume-reviewer/runs", body)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusAccepted {
		t.Fatalf("expected status 202, got %d: %s", rec.Code, rec.Body.String())
	}

	var submitted workflows.RunRecord
	if err := json.NewDecoder(rec.Body).Decode(&submitted); err != nil {
		t.Fatalf("decode 202 body: %v", err)
	}

	// 2. Poll GET /v1/runs/{id} until completed
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		pollReq := httptest.NewRequest(http.MethodGet, "/v1/runs/"+submitted.ID, nil)
		pollRec := httptest.NewRecorder()
		handler.ServeHTTP(pollRec, pollReq)

		var got workflows.RunRecord
		if err := json.NewDecoder(pollRec.Body).Decode(&got); err == nil && got.Status == workflows.StatusCompleted {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}

	// 3. Check /metrics
	mReq := httptest.NewRequest(http.MethodGet, "/metrics", nil)
	mRec := httptest.NewRecorder()
	handler.ServeHTTP(mRec, mReq)
	if !strings.Contains(mRec.Body.String(), "ai_gateway_workflow_runs_total 1") {
		t.Fatalf("unexpected metrics output:\n%s", mRec.Body.String())
	}
}
