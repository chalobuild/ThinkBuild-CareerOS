package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	_ "net/http/pprof" // registers /debug/pprof/ on DefaultServeMux if needed
	"os"
	"os/signal"
	"strings"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/joho/godotenv"
	"github.com/thinkbuild/ai-gateway/internal/api"
	"github.com/thinkbuild/ai-gateway/internal/artifacts"
	"github.com/thinkbuild/ai-gateway/internal/contextengine"
	"github.com/thinkbuild/ai-gateway/internal/contract/adapters"
	contractv1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
	"github.com/thinkbuild/ai-gateway/internal/gateway"
	"github.com/thinkbuild/ai-gateway/internal/operations"
	"github.com/thinkbuild/ai-gateway/internal/store"
	"github.com/thinkbuild/ai-gateway/internal/tenantcfg"
	"github.com/thinkbuild/ai-gateway/internal/tools"
	"github.com/thinkbuild/ai-gateway/internal/workflows"
)

type healthResponse struct {
	Status  string `json:"status"`
	Service string `json:"service"`
}

type generateHTTPRequest struct {
	Model        string  `json:"model"`
	SystemPrompt string  `json:"system_prompt"`
	Prompt       string  `json:"prompt"`
	Temperature  float64 `json:"temperature"`
	MaxTokens    int     `json:"max_tokens"`
	Stream       bool    `json:"stream"`
}

type generateHTTPResponse struct {
	Text      string `json:"text"`
	Model     string `json:"model"`
	TokensIn  int    `json:"tokens_in"`
	TokensOut int    `json:"tokens_out"`
	Cached    bool   `json:"cached,omitempty"`
}

type errorResponse struct {
	Error string `json:"error"`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		slog.Error("failed to encode json response", "error", err)
	}
}

func newMux(
	provider gateway.Provider,
	registry *workflows.Registry,
	runner *workflows.Runner,
	chatSvc *operations.ChatService,
	adapterReg *adapters.Registry,
	cfgResolver *tenantcfg.Resolver,
	signer *artifacts.Signer,
	metrics *api.Metrics,
	ready *atomic.Bool,
	keyHashes map[string]string,
	limiter api.RateLimiter,
) http.Handler {
	root := http.NewServeMux()
	if metrics == nil {
		metrics = &api.Metrics{}
	}
	if adapterReg == nil {
		adapterReg = adapters.NewRegistry()
	}
	if cfgResolver == nil {
		cfgResolver = tenantcfg.NewResolver(nil, time.Minute, nil)
	}

	// Public operational endpoints
	root.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, healthResponse{Status: "ok", Service: "ai-gateway"})
	})
	root.HandleFunc("GET /readyz", func(w http.ResponseWriter, _ *http.Request) {
		if ready != nil && !ready.Load() {
			writeJSON(w, http.StatusServiceUnavailable, errorResponse{Error: "shutting down"})
			return
		}
		writeJSON(w, http.StatusOK, healthResponse{Status: "ready", Service: "ai-gateway"})
	})
	root.HandleFunc("GET /metrics", metrics.Handler())

	// Protected /v1/ routes
	v1 := http.NewServeMux()

	v1.HandleFunc("POST /v1/generate", func(w http.ResponseWriter, r *http.Request) {
		var req generateHTTPRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "invalid JSON body"})
			return
		}
		if strings.TrimSpace(req.Prompt) == "" {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "prompt is required"})
			return
		}

		if req.Stream {
			sp, ok := provider.(gateway.StreamProvider)
			if !ok {
				writeJSON(w, http.StatusNotImplemented, errorResponse{Error: "streaming not supported by configured provider"})
				return
			}
			flusher, ok := w.(http.Flusher)
			if !ok {
				writeJSON(w, http.StatusInternalServerError, errorResponse{Error: "streaming unsupported"})
				return
			}

			ctx, cancel := context.WithTimeout(r.Context(), 2*time.Minute)
			defer cancel()

			chunkCh, err := sp.GenerateStream(ctx, gateway.GenerateRequest{
				Model:        req.Model,
				SystemPrompt: req.SystemPrompt,
				Prompt:       req.Prompt,
				Temperature:  req.Temperature,
				MaxTokens:    req.MaxTokens,
			})
			if err != nil {
				slog.Error("gateway stream failed", "tenant", api.TenantFromContext(r.Context()), "error", err)
				writeJSON(w, http.StatusBadGateway, errorResponse{Error: "upstream LLM stream failed"})
				return
			}

			w.Header().Set("Content-Type", "text/event-stream")
			w.Header().Set("Cache-Control", "no-cache")
			w.Header().Set("Connection", "keep-alive")

			for chunk := range chunkCh {
				if chunk.Err != nil {
					errPayload, _ := json.Marshal(errorResponse{Error: chunk.Err.Error()})
					fmt.Fprintf(w, "data: %s\n\n", errPayload)
					flusher.Flush()
					return
				}
				payload, _ := json.Marshal(chunk)
				fmt.Fprintf(w, "data: %s\n\n", payload)
				flusher.Flush()
			}
			fmt.Fprint(w, "data: [DONE]\n\n")
			flusher.Flush()
			return
		}

		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()

		resp, err := provider.Generate(ctx, gateway.GenerateRequest{
			Model:        req.Model,
			SystemPrompt: req.SystemPrompt,
			Prompt:       req.Prompt,
			Temperature:  req.Temperature,
			MaxTokens:    req.MaxTokens,
			TenantID:     api.TenantFromContext(r.Context()),
		})
		if err != nil {
			slog.Error("gateway generate failed", "tenant", api.TenantFromContext(r.Context()), "error", err)
			writeJSON(w, http.StatusBadGateway, errorResponse{Error: "upstream LLM request failed"})
			return
		}

		writeJSON(w, http.StatusOK, generateHTTPResponse{
			Text:      resp.Text,
			Model:     resp.Model,
			TokensIn:  resp.TokensIn,
			TokensOut: resp.TokensOut,
			Cached:    resp.Cached,
		})
	})

	// Async by default (202 Accepted); pass ?sync=true for immediate blocking execution.
	v1.HandleFunc("POST /v1/workflows/{name}/runs", func(w http.ResponseWriter, r *http.Request) {
		name := r.PathValue("name")
		wf, ok := registry.Get(name)
		if !ok {
			writeJSON(w, http.StatusNotFound, errorResponse{Error: fmt.Sprintf("unknown workflow %q", name)})
			return
		}

		body, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		if err != nil {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "failed to read request body"})
			return
		}

		metrics.WorkflowRuns.Add(1)

		if r.URL.Query().Get("sync") == "true" || runner == nil {
			ctx, cancel := context.WithTimeout(r.Context(), 45*time.Second)
			defer cancel()

			result, err := wf.Execute(ctx, json.RawMessage(body))
			if err != nil {
				metrics.WorkflowError.Add(1)
				slog.Error("workflow run failed", "workflow", name, "tenant", api.TenantFromContext(r.Context()), "error", err)
				writeJSON(w, http.StatusBadGateway, errorResponse{Error: err.Error()})
				return
			}
			writeJSON(w, http.StatusOK, result)
			return
		}

		rec, err := runner.Enqueue(r.Context(), name, api.TenantFromContext(r.Context()), json.RawMessage(body))
		if err != nil {
			metrics.WorkflowError.Add(1)
			if errors.Is(err, workflows.ErrQueueFull) {
				writeJSON(w, http.StatusTooManyRequests, errorResponse{Error: err.Error()})
				return
			}
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: err.Error()})
			return
		}

		writeJSON(w, http.StatusAccepted, rec)
	})

	v1.HandleFunc("GET /v1/runs/{id}", func(w http.ResponseWriter, r *http.Request) {
		if runner == nil {
			writeJSON(w, http.StatusServiceUnavailable, errorResponse{Error: "async runner not configured"})
			return
		}
		rec, ok, err := runner.Get(r.Context(), r.PathValue("id"))
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, errorResponse{Error: err.Error()})
			return
		}
		if !ok {
			writeJSON(w, http.StatusNotFound, errorResponse{Error: "run not found"})
			return
		}
		writeJSON(w, http.StatusOK, rec)
	})

	// SSE progress stream for a run.
	v1.HandleFunc("GET /v1/runs/{id}/events", func(w http.ResponseWriter, r *http.Request) {
		if runner == nil {
			writeJSON(w, http.StatusServiceUnavailable, errorResponse{Error: "async runner not configured"})
			return
		}
		runID := r.PathValue("id")
		rec, ok, err := runner.Get(r.Context(), runID)
		if err != nil || !ok {
			writeJSON(w, http.StatusNotFound, errorResponse{Error: "run not found"})
			return
		}

		flusher, ok := w.(http.Flusher)
		if !ok {
			writeJSON(w, http.StatusInternalServerError, errorResponse{Error: "streaming unsupported"})
			return
		}

		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Connection", "keep-alive")

		writeSSE := func(ev workflows.RunEvent) {
			data, _ := json.Marshal(ev)
			fmt.Fprintf(w, "data: %s\n\n", data)
			flusher.Flush()
		}

		writeSSE(workflows.RunEvent{
			RunID:     rec.ID,
			Status:    rec.Status,
			Message:   "current status",
			Timestamp: time.Now().UTC(),
		})
		if rec.Status == workflows.StatusCompleted || rec.Status == workflows.StatusFailed {
			return
		}

		evCh, unsub := runner.Subscribe(runID)
		defer unsub()

		for {
			select {
			case <-r.Context().Done():
				return
			case ev, open := <-evCh:
				if !open {
					return
				}
				writeSSE(ev)
				if ev.Status == workflows.StatusCompleted || ev.Status == workflows.StatusFailed {
					return
				}
			}
		}
	})

	v1.HandleFunc("GET /v1/capabilities", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, contractv1.CapabilitiesResponse{
			TenantID:         api.TenantFromContext(r.Context()),
			ContractVersions: []string{contractv1.ContractVersion},
			Adapters:         []string{"native-v1", "openai-chat"},
			Operations:       []string{"chat", "analyze", "improve", "preview"},
			DeliveryModes:    []string{"sync", "sse", "polling"},
			MaxContextTokens: 12000,
			MaxMessageChars:  8000,
			ConfigVersion:    1,
		})
	})

	v1.HandleFunc("POST /v1/context/preview", func(w http.ResponseWriter, r *http.Request) {
		raw, err := io.ReadAll(io.LimitReader(r.Body, 2<<20))
		if err != nil {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "failed to read body"})
			return
		}

		adapterID := r.URL.Query().Get("adapter")
		if adapterID == "" {
			adapterID = "native-v1"
		}
		adapter, ok := adapterReg.Get(adapterID)
		if !ok {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "unknown adapter"})
			return
		}

		req, err := adapter.DecodeRequest(raw, contractv1.UnknownReject)
		if err != nil {
			writeJSON(w, adapters.HTTPStatusForError(err), err)
			return
		}
		if err := req.Validate(contractv1.ValidationLimits{
			MaxMessageChars:    8000,
			MaxHistoryMessages: 100,
			MaxResumeChars:     32000,
		}); err != nil {
			writeJSON(w, adapters.HTTPStatusForError(err), err)
			return
		}

		// Dry-run token accounting using Phase 1's ApproxTokenCounter (no LLM call)
		counter := contextengine.NewApproxTokenCounter()
		msgTokens := counter.Count(req.Message.Content)
		histTokens := 0
		for _, m := range req.History.Messages {
			histTokens += counter.Count(m.Content) + 4
		}
		resumeTokens := 0
		if req.Pinned.Resume != nil {
			resumeTokens = counter.Count(req.Pinned.Resume.Text)
		}

		writeJSON(w, http.StatusOK, contractv1.ContextStats{
			Included: map[string]int{
				"latest_message": msgTokens,
				"history":        histTokens,
				"pinned_resume":  resumeTokens,
			},
			BudgetTokens: 12000,
			UsedTokens:   msgTokens + histTokens + resumeTokens,
		})
	})

	v1.HandleFunc("GET /v1/capabilities", func(w http.ResponseWriter, r *http.Request) {
		tenantID := api.TenantFromContext(r.Context())
		resolved, _ := cfgResolver.ResolveForTenant(r.Context(), tenantID, nil)
		writeJSON(w, http.StatusOK, contractv1.CapabilitiesResponse{
			TenantID:         tenantID,
			ContractVersions: []string{contractv1.ContractVersion},
			Adapters:         []string{"native-v1", "openai-chat"},
			Operations:       []string{"chat", "analyze", "improve", "preview"},
			DeliveryModes:    []string{"sync", "sse", "polling"},
			MaxContextTokens: resolved.Config.MaxContextTokens,
			MaxMessageChars:  resolved.Config.MaxMessageChars,
			ConfigVersion:    resolved.Version,
		})
	})

	v1.HandleFunc("POST /v1/context/preview", func(w http.ResponseWriter, r *http.Request) {
		raw, err := io.ReadAll(io.LimitReader(r.Body, 2<<20))
		if err != nil {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "failed to read body"})
			return
		}

		tenantID := api.TenantFromContext(r.Context())
		resolved, err := cfgResolver.ResolveForTenant(r.Context(), tenantID, nil)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, errorResponse{Error: err.Error()})
			return
		}

		adapterID := r.URL.Query().Get("adapter")
		if adapterID == "" {
			adapterID = resolved.Config.AdapterID
		}
		adapter, ok := adapterReg.Get(adapterID)
		if !ok {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "unknown adapter"})
			return
		}

		req, err := adapter.DecodeRequest(raw, contractv1.UnknownFieldPolicy(resolved.Config.UnknownFieldPolicy))
		if err != nil {
			writeJSON(w, adapters.HTTPStatusForError(err), err)
			return
		}
		if err := req.Validate(v1ValidationLimits(resolved.Config)); err != nil {
			writeJSON(w, adapters.HTTPStatusForError(err), err)
			return
		}

		built, err := contextengine.NewBuilder(nil).Build(req, resolved.Config.MaxContextTokens, resolved.Config.RecentWindowMessages)
		if err != nil {
			writeJSON(w, adapters.HTTPStatusForError(err), err)
			return
		}
		writeJSON(w, http.StatusOK, built.Stats)
	})

	v1.HandleFunc("POST /v1/chat/turn", func(w http.ResponseWriter, r *http.Request) {
		if chatSvc == nil {
			writeJSON(w, http.StatusServiceUnavailable, errorResponse{Error: "chat service not configured"})
			return
		}
		raw, err := io.ReadAll(io.LimitReader(r.Body, 2<<20))
		if err != nil {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "failed to read body"})
			return
		}

		tenantID := api.TenantFromContext(r.Context())
		resolved, err := cfgResolver.ResolveForTenant(r.Context(), tenantID, nil)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, errorResponse{Error: err.Error()})
			return
		}

		adapterID := r.URL.Query().Get("adapter")
		if adapterID == "" {
			adapterID = resolved.Config.AdapterID
		}
		adapter, ok := adapterReg.Get(adapterID)
		if !ok {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "unknown adapter"})
			return
		}

		req, err := adapter.DecodeRequest(raw, contractv1.UnknownFieldPolicy(resolved.Config.UnknownFieldPolicy))
		if err != nil {
			writeJSON(w, adapters.HTTPStatusForError(err), err)
			return
		}

		ctx, cancel := context.WithTimeout(r.Context(), 45*time.Second)
		defer cancel()

		resp, err := chatSvc.ExecuteTurn(ctx, tenantID, r.Header.Get("Idempotency-Key"), req)
		if err != nil {
			if _, isAPI := contractv1.IsAPIError(err); isAPI {
				writeJSON(w, adapters.HTTPStatusForError(err), err)
				return
			}
			slog.Error("chat turn failed", "tenant", tenantID, "error", err)
			writeJSON(w, http.StatusBadGateway, errorResponse{Error: "chat turn failed"})
			return
		}

		encoded, err := adapter.EncodeResponse(resp)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, errorResponse{Error: err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, encoded)
	})

	v1.HandleFunc("POST /v1/chat/summarize", func(w http.ResponseWriter, r *http.Request) {
		var req operations.SummarizeRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "invalid JSON body"})
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
		defer cancel()

		resp, err := chatSvc.Summarize(ctx, api.TenantFromContext(r.Context()), req)
		if err != nil {
			if _, isAPI := contractv1.IsAPIError(err); isAPI {
				writeJSON(w, adapters.HTTPStatusForError(err), err)
				return
			}
			writeJSON(w, http.StatusBadGateway, errorResponse{Error: "summarize failed"})
			return
		}
		writeJSON(w, http.StatusOK, resp)
	})

	v1.HandleFunc("POST /v1/chat/extract", func(w http.ResponseWriter, r *http.Request) {
		var req operations.ExtractRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "invalid JSON body"})
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()

		resp, err := chatSvc.Extract(ctx, api.TenantFromContext(r.Context()), req)
		if err != nil {
			if _, isAPI := contractv1.IsAPIError(err); isAPI {
				writeJSON(w, adapters.HTTPStatusForError(err), err)
				return
			}
			writeJSON(w, http.StatusBadGateway, errorResponse{Error: "extract failed"})
			return
		}
		writeJSON(w, http.StatusOK, resp)
	})

	v1.HandleFunc("POST /v1/artifacts/verify", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Payload   any    `json:"payload"`
			Signature string `json:"signature"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, errorResponse{Error: "invalid JSON body"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]bool{
			"valid": signer != nil && signer.Verify(req.Payload, req.Signature),
		})
	})

	protectedV1 := api.APIKeyAuth(keyHashes)(api.RateLimit(limiter, 60, time.Minute)(v1))
	root.Handle("/v1/", protectedV1)

	return metrics.Middleware(root)
}

func main() {
	_ = godotenv.Load()
	apiKey := os.Getenv("GEMINI_API_KEY")
	geminiClient, err := gateway.NewGeminiClient(apiKey)
	if err != nil {
		slog.Error("failed to initialize gemini client", "error", err)
		os.Exit(1)
	}

	var primary gateway.Provider = gateway.WithCircuitBreaker(
		gateway.WithRetry(geminiClient, 3, 250*time.Millisecond),
		5, 30*time.Second,
	)

	providers := []gateway.Provider{primary}
	if projectID := os.Getenv("GCP_PROJECT_ID"); projectID != "" {
		mgClient, err := gateway.NewModelGardenClient(context.Background(), gateway.ModelGardenConfig{
			ProjectID:    projectID,
			Location:     os.Getenv("GCP_LOCATION"),
			DefaultModel: os.Getenv("GCP_MODEL_GARDEN_MODEL"),
		})
		if err != nil {
			slog.Warn("gcp model garden fallback disabled", "reason", err)
		} else {
			slog.Info("gcp model garden fallback enabled", "project", projectID)
			providers = append(providers, gateway.WithCircuitBreaker(
				gateway.WithRetry(mgClient, 2, 250*time.Millisecond),
				5, 30*time.Second,
			))
		}
	}

	var provider gateway.Provider = gateway.NewFallbackProvider(providers...)

	var limiter api.RateLimiter
	var idempStore operations.IdempotencyStore
	if redisAddr := os.Getenv("REDIS_ADDR"); redisAddr != "" {
		rs, err := store.NewRedisStore(context.Background(), redisAddr, os.Getenv("REDIS_PASSWORD"), 0)
		if err != nil {
			slog.Warn("redis unavailable, running without cache/rate-limit", "error", err)
		} else {
			defer rs.Close()
			slog.Info("redis connected", "addr", redisAddr)
			provider = gateway.WithCache(provider, rs, 24*time.Hour)
			limiter = rs
			idempStore = rs
		}
	}

	keyHashes := api.ParseAPIKeys(os.Getenv("API_KEYS"))
	if len(keyHashes) == 0 {
		slog.Warn("API_KEYS not set; /v1/ endpoints running in dev-tenant mode")
	}

	var gcsFetcher tools.FileFetcher
	if gcs, err := tools.NewGCSFetcher(context.Background()); err != nil {
		slog.Warn("gcs fetcher disabled (using HTTP and local dataset/ fallback)", "reason", err)
	} else {
		defer gcs.Close()
		gcsFetcher = gcs
	}

	fetcher := tools.NewMultiFetcher(gcsFetcher, tools.NewHTTPFetcher(), tools.NewLocalFetcher("dataset"))
	reviewer := workflows.NewReviewer(provider, fetcher)
	improver := workflows.NewImprover(provider, fetcher, reviewer)

	toolRegistry := tools.NewToolRegistry()
	_ = toolRegistry.Register(tools.NewResumeAnalyzerTool(fetcher))
	agent := workflows.NewResumeAgent(provider, toolRegistry, 5)

	registry := workflows.NewRegistry()
	_ = registry.Register(workflows.NewTypedWorkflow("resume-reviewer", reviewer.Run))
	_ = registry.Register(workflows.NewTypedWorkflow("resume-improver", improver.Run))
	_ = registry.Register(workflows.NewTypedWorkflow("resume-agent", agent.Run))
	slog.Info("workflows registered", "workflows", registry.Names())

	signingSecret := os.Getenv("ARTIFACT_SIGNING_SECRET")
	if signingSecret == "" {
		signingSecret = "dev-insecure-signing-secret"
		slog.Warn("ARTIFACT_SIGNING_SECRET not set; using dev signing secret")
	}
	signer, _ := artifacts.NewSigner("k1", map[string]string{"k1": signingSecret})

	runner := workflows.NewRunner(registry, workflows.NewMemoryRunStore(), 4, 100)
	cfgResolver := tenantcfg.NewResolver(tenantcfg.NewMemoryConfigStore(), 30*time.Second, nil)
	adapterReg := adapters.NewRegistry()
	ctxBuilder := contextengine.NewBuilder(nil).WithSigner(signer)
	chatSvc := operations.NewChatService(provider, cfgResolver, ctxBuilder, idempStore).WithSigner(signer)
	metrics := &api.Metrics{}
	var ready atomic.Bool
	ready.Store(true)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           newMux(provider, registry, runner, chatSvc, adapterReg, cfgResolver, signer, metrics, &ready, keyHashes, limiter),
		ReadHeaderTimeout: 10 * time.Second,
	}

	// Listen for SIGINT / SIGTERM for graceful shutdown.
	sigCtx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	go func() {
		slog.Info("starting server", "addr", srv.Addr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("server stopped with error", "error", err)
			os.Exit(1)
		}
	}()

	<-sigCtx.Done()
	slog.Info("shutdown signal received, draining requests")
	ready.Store(false)

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("http server shutdown error", "error", err)
	}
	runner.Shutdown()
	slog.Info("server exited cleanly")
}

func v1ValidationLimits(cfg tenantcfg.Config) contractv1.ValidationLimits {
	return contractv1.ValidationLimits{
		MaxMessageChars:    cfg.MaxMessageChars,
		MaxHistoryMessages: 100,
		MaxResumeChars:     64000,
	}
}
