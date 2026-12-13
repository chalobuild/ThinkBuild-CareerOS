# CareerOS `ai-gateway` — Architecture & Code Context

A fault-tolerant, low-cost AI Gateway and pluggable Workflow/Agent service written in Go (`1.26.1`). Every workflow and agent calls LLMs exclusively through `gateway.Provider` so retries, circuit breaking, fallback, caching, and usage tracking apply uniformly.

---

## 1. Package & File Map

```text
ai-gateway/
├── .env                                # Local env vars (gitignored)
├── go.mod / go.sum                     # Module: github.com/thinkbuild/ai-gateway
├── dataset/
│   └── sample_resume.txt               # Local fallback test resumes
├── migrations/
│   └── 001_init.sql                    # Postgres schema (tenants, workflow_runs, usage_events)
├── cmd/server/
│   ├── main.go                         # Entrypoint, DI wiring, HTTP routes, graceful shutdown
│   └── main_test.go                    # HTTP handler tests (healthz, readyz, generate, async runs)
└── internal/
    ├── api/
    │   ├── middleware.go               # APIKeyAuth (SHA-256), TenantFromContext, RateLimit
    │   ├── middleware_test.go
    │   └── metrics.go                  # Lock-free atomic Prometheus counters (/metrics)
    ├── gateway/
    │   ├── gateway.go                  # Provider, StreamProvider, ToolSpec/Call/Result, UpstreamError, IsRetryable
    │   ├── gemini.go                   # GeminiClient (v1beta generateContent, streamGenerateContent, function calling)
    │   ├── modelgarden.go              # ModelGardenClient (Vertex AI OpenAI-compatible chat/completions via GCP ADC)
    │   ├── resilience.go               # RetryProvider (backoff+jitter), CircuitBreakerProvider, FallbackProvider
    │   ├── cache.go                    # CacheProvider (SHA-256 request key, fail-open)
    │   ├── resilience_test.go
    │   ├── cache_test.go
    │   └── stream_test.go
    ├── store/
    │   └── redis.go                    # RedisStore implementing gateway.CacheStore + api.RateLimiter (Lua script)
    ├── tools/
    │   ├── fetcher.go                  # FileFetcher + MultiFetcher (gs://, http(s)://, local dataset/ fallback)
    │   ├── parser.go                   # ExtractText (.pdf, .docx via archive/zip+xml, .txt; 10 MB cap)
    │   ├── ats.go                      # RunATSChecks (deterministic, 0-LLM-cost) + RedactPII
    │   ├── analyzer_tool.go            # Tool, ToolRegistry, ResumeAnalyzerTool ("analyze_resume")
    │   ├── fetcher_test.go
    │   ├── parser_test.go
    │   ├── ats_test.go                 # Includes BenchmarkRunATSChecks
    │   └── analyzer_tool_test.go
    └── workflows/
        ├── registry.go                 # Workflow interface, TypedWorkflow[In, Out], Registry
        ├── reviewer.go                 # Reviewer (hybrid 40% deterministic + 60% LLM structured JSON)
        ├── improver.go                 # Improver (composes Reviewer; grounded suggestions + bullet rewrites)
        ├── agent.go                    # ResumeAgent (bounded tool-calling loop with ToolRegistry)
        ├── runner.go                   # Async Runner (bounded worker pool, LoadShedding, SSE pub/sub, MemoryRunStore)
        ├── reviewer_test.go
        ├── improver_test.go
        ├── agent_test.go
        └── runner_test.go
```

---

## 2. Gateway Composition Stack

In `cmd/server/main.go`, providers are composed using the Decorator pattern (all implementing `gateway.Provider` and `gateway.StreamProvider`):

```text
CacheProvider (Redis, 24h TTL, fail-open)
  └── FallbackProvider
        ├── CircuitBreakerProvider (5 failures, 30s cooldown)
        │     └── RetryProvider (3 attempts, exp backoff + jitter on 429/5xx/timeouts)
        │           └── GeminiClient (default: gemini-3.8-flash on v1beta)
        └── CircuitBreakerProvider (optional, when GCP_PROJECT_ID is set)
              └── RetryProvider (2 attempts)
                    └── ModelGardenClient (Vertex AI OpenAI-compatible endpoint via ADC)
```

- **Windows / Wi-Fi networking**: Both `GeminiClient`, `ModelGardenClient`, and `HTTPFetcher` configure `http.Transport` with `Proxy: http.ProxyFromEnvironment` and an IPv4-only dialer (`"tcp4"`) to avoid IPv6 dial hangs.
- **Streaming failover rule**: `GenerateStream` only retries or fails over **before the first token** is sent.

---

## 3. Workflows, Tools & HTTP API

### Public Endpoints
| Method | Path | Purpose |
|---|---|---|
| `GET` | `/healthz` | Liveness probe |
| `GET` | `/readyz` | Readiness probe (returns `503` during graceful shutdown) |
| `GET` | `/metrics` | Prometheus text metrics (`ai_gateway_http_requests_total`, `ai_gateway_workflow_runs_total`, `ai_gateway_workflow_errors_total`) |

### Protected `/v1/` Endpoints (`APIKeyAuth` → `RateLimit`)
| Method | Path | Purpose |
|---|---|---|
| `POST` | `/v1/generate` | Direct LLM generation; pass `"stream": true` for token-by-token SSE (`data: {"delta":"..."}\n\n` ... `data: [DONE]`) |
| `POST` | `/v1/workflows/{name}/runs` | Enqueues async run (`202 Accepted` with `run.id`), or pass `?sync=true` for immediate execution (`200 OK`) |
| `GET` | `/v1/runs/{id}` | Poll async run status (`queued`, `running`, `completed`, `failed`) and result |
| `GET` | `/v1/runs/{id}/events` | SSE stream of run lifecycle events using `http.Flusher` |

### Registered Workflows (`workflows.Registry`)
1. **`resume-reviewer`**: `MultiFetcher` → `ExtractText` (fail-fast before LLM) → `RunATSChecks` → `RedactPII` → `ScoreResumeTextWithJD` (strict JSON schema) → `ReviewReport`.
2. **`resume-improver`**: Composes `Reviewer.Run`, then generates grounded `Suggestions` and `RewrittenBullets` (hard rule: never fabricate metrics; inserts `[add metric: ...]` placeholders with `needs_metric: true`).
3. **`resume-agent`**: Bounded tool-calling loop (`maxSteps = 5`) using `tools.ToolRegistry` with `ResumeAnalyzerTool` (`analyze_resume`).

---

## 4. Configuration (`.env` in `ai-gateway/`)

| Variable | Required | Default / Behavior |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Passed via `x-goog-api-key` header (never in URLs/logs) |
| `PORT` | No | `8080` |
| `API_KEYS` | No | Comma-separated `tenant:secret`; if unset, runs in `dev-tenant` mode |
| `REDIS_ADDR` / `REDIS_PASSWORD` | No | Enables response cache + 60 RPM/tenant rate limit; fails open if down/unset |
| `GCP_PROJECT_ID` | No | Enables `ModelGardenClient` fallback (with `GCP_LOCATION`, `GCP_MODEL_GARDEN_MODEL`) |
| Google ADC (`GOOGLE_APPLICATION_CREDENTIALS`) | No | Enables `gs://` via `GCSFetcher` and Model Garden auth; falls back to HTTP + `dataset/` locally |

---

## 5. Key Invariants & Guardrails
- **PII Protection**: `tools.RedactPII` masks emails and phone numbers before resume text is sent to any LLM.
- **Prompt Injection Defense**: Resume content is wrapped in `<resume>...</resume>` and system prompts instruct models to treat it as untrusted data; deterministic ATS checks stay in plain Go.
- **Fail-Open Non-Critical Deps**: Redis cache/rate-limit errors log a warning and allow requests through.
- **Load Shedding**: `Runner.Enqueue` uses a non-blocking `select` on a bounded `jobs` channel (100) and returns `429 Too Many Requests` (`ErrQueueFull`) when saturated.
- **Graceful Shutdown**: `signal.NotifyContext` flips `/readyz` to `503`, calls `srv.Shutdown`, and drains `runner.Shutdown()`.

---

## 6. Commands
```powershell
# Run unit tests
go test -v ./...

# Run deterministic ATS benchmark
go test -bench=BenchmarkRunATSChecks ./internal/tools

# Run server locally (loads ai-gateway/.env)
go run ./cmd/server
```

---

## 7. Next / Remaining Production Enhancements
- Implement a PostgreSQL `workflows.RunStore` (using `migrations/001_init.sql`) to replace `MemoryRunStore` for durable cross-instance runs.
- Add `ModelGardenClient.GenerateStream` for streaming parity on the fallback provider.
- Add an OpenAI-compatible `POST /v1/chat/completions` adapter if external apps expect the OpenAI wire format.
