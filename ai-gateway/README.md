# CareerOS `ai-gateway`

> A fault-tolerant, stateless, multi-tenant **AI Gateway**, **Context Engine**, and **Pluggable Workflow/Agent Service** written in Go (`1.26.1`).

`ai-gateway` centralizes all LLM calls across CareerOS applications behind a single resilient interface, hosts deterministic + LLM resume workflows (`resume-reviewer`, `resume-improver`, `resume-agent`), and provides a **stateless, client-owned chat engine** with layered tenant configuration, HMAC-signed artifacts, and deterministic anti-hallucination verification.

---

## Table of Contents
1. [Design Principles](#1-design-principles)
2. [Architecture](#2-architecture)
3. [Project Layout](#3-project-layout)
4. [Quick Start (Local Development)](#4-quick-start-local-development)
5. [Configuration & Environment Variables](#5-configuration--environment-variables)
6. [Gateway Layer & Resilience](#6-gateway-layer--resilience)
7. [Resume Workflows, Tools & Async Runner](#7-resume-workflows-tools--async-runner)
8. [Stateless Context Engine & Client-Owned Chat](#8-stateless-context-engine--client-owned-chat)
9. [HTTP API Reference & Examples](#9-http-api-reference--examples)
10. [Database Migrations](#10-database-migrations)
11. [Testing, Benchmarks & Conformance](#11-testing-benchmarks--conformance)

---

## 1. Design Principles

| Principle | How It Is Implemented |
|---|---|
| **Stateless gateway** | No chat sessions or messages are stored at rest by the gateway. Any instance can serve any turn. |
| **Client-owned history** | Calling backends store their own chat history, resume versions, and confirmed facts, sending curated context per turn (or via `hashref` / `callback`). |
| **Numbers never come from the model** | ATS scores come from deterministic Go checks (`RunATSChecks`) and HMAC-signed `review_report` artifacts, verified by `ScoreIntegrityCheck`. |
| **Fail-fast cost control** | File parsing and deterministic ATS checks run in plain Go before any LLM call; invalid/unreadable files spend zero tokens. |
| **Fail-open non-critical deps** | If Redis is down or unconfigured, response caching, idempotency dedupe, and rate limiting degrade gracefully (`meta.degraded: ["redis_unavailable"]`). |
| **PII & prompt-injection defense** | Emails/phones (and URLs/IDs in `strict` mode) are redacted before LLM calls; untrusted resume/history text is wrapped in XML delimiters (`<resume>`, `<job_description>`). |
| **No content in logs** | Structured `log/slog` logs record tenant IDs, request IDs, and token counts — never resume text or message bodies (enforced by `TestNoContentLoggedDuringChatTurn`). |

---

## 2. Architecture

```text
Client Backend / App
       │  (X-API-Key / Bearer, Idempotency-Key)
       ▼
┌──────────────────────────────────────────────────────────────────────┐
│ HTTP Edge (cmd/server/main.go)                                       │
│   Metrics Middleware → APIKeyAuth (SHA-256) → RateLimit (Redis Lua)  │
└──────────────────────────────┬───────────────────────────────────────┘
                               │
       ┌───────────────────────┴───────────────────────┐
       ▼                                               ▼
┌─────────────────────────────────┐     ┌──────────────────────────────┐
│ Stateless Chat & Context Engine │     │ Pluggable Workflows & Agents │
│  • Adapters (native-v1, openai) │     │  • Registry (TypedWorkflow)  │
│  • TenantCfg (layered resolver) │     │  • resume-reviewer           │
│  • Sources (inline/hashref/cb)  │     │  • resume-improver           │
│  • Builder (resume-chat/v1)     │     │  • resume-agent (ToolLoop)   │
│  • Verify (quote/score/metric)  │     │  • Async Runner (SSE + Pool) │
│  • Signer (HMAC-SHA256 + kid)   │     └──────────────┬───────────────┘
└──────────────┬──────────────────┘                    │
               └───────────────────┬───────────────────┘
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│ Gateway Decorator Stack (internal/gateway)                           │
│   CacheProvider (Redis, tenant-namespaced, SkipCache for chat)       │
│     └── FallbackProvider                                             │
│           ├── CircuitBreaker(Retry(GeminiClient))                    │
│           └── CircuitBreaker(Retry(ModelGardenClient)) [optional]    │
└──────┬───────────────────────────┬───────────────────────────┬───────┘
       ▼                           ▼                           ▼
     Redis                    PostgreSQL                 LLM Providers
 (cache, rate limit,     (tenant_config, runs,         (Gemini v1beta,
  idempotency, hashref)   usage_events, dlq)            Vertex Model Garden)
```

---

## 3. Project Layout

```text
ai-gateway/
├── .env                                # Local environment variables (gitignored)
├── docker-compose.yml                  # Local PostgreSQL 16 + Redis 7
├── go.mod / go.sum                     # Go 1.26.1 module (github.com/thinkbuild/ai-gateway)
├── AGENTS.md                           # Architecture & code context for AI coding agents
├── chat-history-plan.md                # Stateless Context Engine design & phase roadmap
├── dataset/
│   └── sample_resume.txt               # Local fallback resume for testing without GCS
├── docs/
│   ├── openapi.yaml                    # OpenAPI 3.1 specification
│   ├── client-integration-guide.md     # Client backend integration walkthrough
│   └── conformance/
│       └── conformance_test.go         # End-to-end client conformance suite
├── migrations/
│   ├── 001_init.sql                    # Base tenants, workflow_runs, usage_events
│   ├── 002_tenant_config.sql           # Versioned tenant_config_versions
│   ├── 003_run_records.sql             # Short-TTL run_records + webhook_dlq
│   └── 004_usage_session_tags.sql      # Session/user-tagged usage_events
├── cmd/server/
│   ├── main.go                         # Entrypoint, DI wiring, routes, graceful shutdown
│   └── main_test.go                    # HTTP handler tests
└── internal/
    ├── api/
    │   ├── middleware.go               # APIKeyAuth (SHA-256), TenantFromContext, RateLimit
    │   ├── middleware_test.go
    │   └── metrics.go                  # Lock-free atomic Prometheus counters (/metrics)
    ├── artifacts/
    │   ├── signer.go                   # HMAC-SHA256 signing & verification with kid rotation
    │   └── signer_test.go
    ├── authn/
    │   ├── tokens.go                   # Short-lived HMAC-signed bearer tokens for frontends
    │   └── tokens_test.go
    ├── contextengine/
    │   ├── tokens.go                   # TokenCounter interface + ApproxTokenCounter
    │   ├── builder.go                  # Prompt layout (resume-chat/v1) + priority budgeting
    │   ├── redaction/                  # Pluggable redaction policies (standard, strict, none)
    │   ├── sources/                    # History sources (inline, hashref, callback)
    │   └── *_test.go
    ├── contract/
    │   ├── v1/types.go                 # Versioned ChatTurnRequest/Response, APIError, Validate
    │   └── adapters/                   # Request/response adapters (native-v1, openai-chat)
    ├── delivery/
    │   ├── webhook.go                  # HMAC-signed webhook delivery with retries + DLQ
    │   └── webhook_test.go
    ├── gateway/
    │   ├── gateway.go                  # Provider, StreamProvider, ToolSpec/Call, UpstreamError
    │   ├── gemini.go                   # GeminiClient (generateContent, SSE stream, tool calling)
    │   ├── modelgarden.go              # ModelGardenClient (Vertex AI OpenAI-compatible API)
    │   ├── resilience.go               # RetryProvider, CircuitBreakerProvider, FallbackProvider
    │   ├── cache.go                    # CacheProvider (tenant-namespaced, SkipCache, fail-open)
    │   └── *_test.go
    ├── operations/
    │   ├── chat.go                     # ChatService (idempotency, config, context, verify, analyze)
    │   ├── summarize.go                # Summarize & Extract (cheap SummaryModel)
    │   └── *_test.go
    ├── store/
    │   ├── redis.go                    # RedisStore (CacheStore + Lua RateLimiter)
    │   └── postgres.go                 # PostgresRunStore + PostgresConfigStore (database/sql)
    ├── tenantcfg/
    │   ├── config.go                   # Schema, bounds, layered Resolve, override clamping
    │   ├── store.go                    # ConfigStore, MemoryConfigStore, TTL Resolver + fallback
    │   └── config_test.go
    ├── tools/
    │   ├── fetcher.go                  # FileFetcher + MultiFetcher (gs://, http(s)://, dataset/)
    │   ├── parser.go                   # ExtractText (.pdf, .docx, .txt; 10 MB cap)
    │   ├── ats.go                      # RunATSChecks (0-LLM-cost) + RedactPII
    │   ├── analyzer_tool.go            # Tool, ToolRegistry, ResumeAnalyzerTool (analyze_resume)
    │   └── *_test.go
    ├── verify/
    │   ├── pipeline.go                 # QuoteMatchCheck, ScoreIntegrityCheck, InventedMetricCheck
    │   └── pipeline_test.go
    └── workflows/
        ├── registry.go                 # Workflow interface, TypedWorkflow[In, Out], Registry
        ├── reviewer.go                 # Reviewer (40% deterministic + 60% LLM structured JSON)
        ├── improver.go                 # Improver (composes Reviewer; grounded bullet rewrites)
        ├── agent.go                    # ResumeAgent (bounded tool-calling loop)
        ├── runner.go                   # Async Runner (worker pool, ErrQueueFull, SSE pub/sub)
        └── *_test.go
```

---

## 4. Quick Start (Local Development)

### Prerequisites
- **Go 1.26+**
- **Gemini API Key** (`GEMINI_API_KEY`)
- *(Optional)* **Docker** for local PostgreSQL + Redis

### 1. Install dependencies & configure `.env`
From `ai-gateway/`:
```powershell
go mod tidy
```

Create `ai-gateway/.env`:
```env
GEMINI_API_KEY=your-gemini-api-key
PORT=8080

# Optional: comma-separated tenant:secret pairs (if omitted, runs in dev-tenant mode)
# API_KEYS=careeros:dev-secret,mobile:mobile-secret

# Optional: Redis (if omitted, caching/rate-limiting/idempotency fail open)
# REDIS_ADDR=localhost:6379

# Optional: GCP Model Garden fallback & gs:// GCS fetcher (uses Application Default Credentials)
# GCP_PROJECT_ID=your-gcp-project
# GCP_LOCATION=us-central1
# GCP_MODEL_GARDEN_MODEL=google/gemini-2.5-flash

# Optional: HMAC key for signing review reports and summaries
# ARTIFACT_SIGNING_SECRET=change-me-in-prod
```

### 2. *(Optional)* Start Postgres & Redis
```powershell
docker compose up -d
```

### 3. Run the server
```powershell
go run ./cmd/server
```
Verify it is up:
```powershell
Invoke-RestMethod http://localhost:8080/healthz
```

---

## 5. Configuration & Environment Variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | **Yes** | — | Sent via `x-goog-api-key` header (never in URLs or logs) |
| `PORT` | No | `8080` | HTTP listen port |
| `API_KEYS` | No | `""` (dev mode) | `tenant1:secret1,tenant2:secret2` (hashed with SHA-256 in memory) |
| `REDIS_ADDR` | No | `""` | Enables Redis response cache, Lua rate limiting, and chat idempotency |
| `REDIS_PASSWORD` | No | `""` | Redis auth password |
| `GCP_PROJECT_ID` | No | `""` | Enables `ModelGardenClient` fallback via GCP ADC |
| `GCP_LOCATION` | No | `us-central1` | Vertex AI region |
| `GCP_MODEL_GARDEN_MODEL` | No | `""` | Model ID in Vertex AI Model Garden (e.g. `google/gemini-2.5-flash`, Llama, etc.) |
| `ARTIFACT_SIGNING_SECRET` | No | dev secret | HMAC-SHA256 secret for signing reports/summaries |
| `GOOGLE_APPLICATION_CREDENTIALS` | No | ADC | Enables `gs://` resume fetching and Model Garden auth |

---

## 6. Gateway Layer & Resilience

Every LLM call flows through `gateway.Provider` (and `gateway.StreamProvider` for SSE):

1. **Retries (`RetryProvider`)**: Exponential backoff with full jitter (`select` on `ctx.Done()` vs `time.After`). Retries **only** on `429`, `5xx`, and timeouts (`IsRetryable`), never on `4xx` or cancelled contexts.
2. **Circuit Breaker (`CircuitBreakerProvider`)**: Thread-safe (`sync.Mutex`) 3-state machine (`Closed` → `Open` after 5 consecutive failures for 30s cooldown → `HalfOpen` probe). Fails fast with `ErrCircuitOpen`.
3. **Fallback Chain (`FallbackProvider`)**: Tries Gemini first, then falls back to GCP Model Garden if configured.
4. **Response Cache (`CacheProvider`)**: SHA-256 key namespaced by `tenant_id` (`llm:resp:<tenant>:<hash>`). Automatically bypassed when `SkipCache: true` (used by all chat operations).
5. **Streaming (`GenerateStream`)**: Uses Gemini's `:streamGenerateContent?alt=sse` endpoint. Retries and fallback happen **only before the first token** is sent.
6. **IPv4 Dialer**: HTTP transports use `Proxy: http.ProxyFromEnvironment` and `"tcp4"` dialer to avoid IPv6 dial hangs on Windows/Wi-Fi.

---

## 7. Resume Workflows, Tools & Async Runner

### Registered Workflows (`workflows.Registry`)
- **`resume-reviewer`**: `MultiFetcher` → `ExtractText` (`.pdf`, `.docx`, `.txt`) → `RunATSChecks` (zero LLM cost) → `RedactPII` → `ScoreResumeTextWithJD` (strict JSON schema) → `ReviewReport` (40% deterministic + 60% LLM).
- **`resume-improver`**: Composes `Reviewer.Run`, then generates grounded `Suggestions` and `RewrittenBullets`. Enforces the hard rule: **never fabricate experience or numbers** (inserts `[add metric: ...]` with `needs_metric: true`).
- **`resume-agent`**: Bounded tool-calling loop (`maxSteps = 5`) using `ToolRegistry` and `ResumeAnalyzerTool` (`analyze_resume`).

### File Fetching (`MultiFetcher`)
- `gs://bucket/object` → `GCSFetcher` (GCP Application Default Credentials)
- `http://` or `https://` → `HTTPFetcher` (e.g. signed URLs)
- Plain filename (e.g. `sample_resume.txt`) or `local://...` → `LocalFetcher` reading from `ai-gateway/dataset/` (with `filepath.Base` path-traversal protection)

### Async Worker Pool (`workflows.Runner`)
- `POST /v1/workflows/{name}/runs` enqueues onto a bounded channel (`100`) and returns `202 Accepted` (`ErrQueueFull` → `429` load shedding).
- Pass `?sync=true` to run synchronously and get `200 OK` immediately.
- Graceful shutdown (`SIGINT` / `SIGTERM`): flips `/readyz` to `503`, drains HTTP connections (`srv.Shutdown`), and waits for in-flight workers (`runner.Shutdown`).

---

## 8. Stateless Context Engine & Client-Owned Chat

- **Layered Tenant Config (`internal/tenantcfg`)**: Resolves `global` → `plan` (`free`, `standard`, `enterprise`) → `tenant` → clamped per-request overrides. Supports versioned rollbacks and last-known-good fallback (`degraded: config_stale`).
- **Contract & Adapters (`internal/contract`)**: Strict role validation (only `user` / `assistant` accepted from clients), size caps, unknown-field policies (`ignore`, `warn`, `reject`), and switchable adapters (`native-v1`, `openai-chat`).
- **Context Builder (`internal/contextengine`)**: Assembles `resume-chat/v1` prompt layout within `MaxContextTokens`. Never silently truncates pinned state (`ErrCodeContextTooLarge`), omits stale/unverified reports (`StaleIgnored`), and supports `inline`, `hashref`, and `callback` history sources plus `standard`/`strict`/`none` redaction policies.
- **Verification Pipeline (`internal/verify`)**: Runs `QuoteMatchCheck`, `ScoreIntegrityCheck`, and `InventedMetricCheck` on chat replies, with a retry-once policy and safe fallback.
- **Signed Artifacts (`internal/artifacts`)**: Reports and summaries are signed with `<kid>.<hex-hmac-sha256>` supporting key rotation.

---

## 9. HTTP API Reference & Examples

### Public Operational Endpoints
| Method | Path | Description |
|---|---|---|
| `GET` | `/healthz` | Liveness probe (`200 OK`) |
| `GET` | `/readyz` | Readiness probe (`200 OK`, or `503` during shutdown) |
| `GET` | `/metrics` | Prometheus text counters (`http_requests`, `workflow_runs`, `chat_turns`, `verification_failures`, `degraded`, `webhook_deliveries`) |

### Protected `/v1/` Endpoints
*(Pass `X-API-Key: <secret>` if `API_KEYS` is configured.)*

| Method | Path | Description |
|---|---|---|
| `GET` | `/v1/capabilities` | Returns tenant limits, adapters, operations, and `config_version` |
| `POST` | `/v1/context/preview` | Dry-run token budget & `context_stats` without calling an LLM |
| `POST` | `/v1/chat/turn` | Stateless chat turn or `options.action: "analyze"` (supports `Idempotency-Key` & `?adapter=openai-chat`) |
| `POST` | `/v1/chat/summarize` | Generate a signed structured summary from raw messages |
| `POST` | `/v1/chat/extract` | Extract `suggested_title` and `candidate_facts` |
| `POST` | `/v1/artifacts/verify` | Verify `{ "payload": {...}, "signature": "..." }` |
| `POST` | `/v1/generate` | Direct LLM call (set `"stream": true` for ChatGPT-style SSE token streaming) |
| `POST` | `/v1/workflows/{name}/runs` | Run `resume-reviewer`, `resume-improver`, or `resume-agent` (`202` async or `?sync=true`) |
| `GET` | `/v1/runs/{id}` | Poll async run status and result |
| `GET` | `/v1/runs/{id}/events` | SSE stream of run lifecycle updates |

### Example Requests (Postman / cURL)

**1. Streaming Generate (`POST /v1/generate`)**
```bash
curl --location 'http://localhost:8080/v1/generate' \
--header 'Content-Type: application/json' \
--data '{
  "prompt": "Explain Go channels in 3 sentences.",
  "stream": true
}'
```

**2. Stateless Chat Turn with In-Chat Resume Analysis (`POST /v1/chat/turn`)**
```bash
curl --location 'http://localhost:8080/v1/chat/turn' \
--header 'Content-Type: application/json' \
--header 'Idempotency-Key: turn-001' \
--data '{
  "session_tag": "sess-123",
  "message": { "content": "Analyze my resume for a Go backend role." },
  "pinned": {
    "resume": { "version_id": "v1", "text": "Alice Student. Skills: Go, PostgreSQL, Redis." },
    "job_description": { "text": "Seeking Go, PostgreSQL, Redis, and Kubernetes." }
  },
  "options": { "action": "analyze" }
}'
```

**3. Sync ATS Resume Improver (`POST /v1/workflows/resume-improver/runs?sync=true`)**
```bash
curl --location 'http://localhost:8080/v1/workflows/resume-improver/runs?sync=true' \
--header 'Content-Type: application/json' \
--data '{
  "resume_uri": "sample_resume.txt",
  "job_description": "Looking for a Go backend intern with PostgreSQL, Redis, and Kubernetes."
}'
```

**4. Tool-Calling Resume Agent (`POST /v1/workflows/resume-agent/runs?sync=true`)**
```bash
curl --location 'http://localhost:8080/v1/workflows/resume-agent/runs?sync=true' \
--header 'Content-Type: application/json' \
--data '{
  "query": "Please review sample_resume.txt for a Go backend intern role."
}'
```

---

## 10. Database Migrations

Located in `ai-gateway/migrations/` (auto-applied by `docker-compose.yml` on first Postgres startup):
- `001_init.sql` — base `tenants`, `workflow_runs`, `usage_events`
- `002_tenant_config.sql` — `tenant_config_versions` (versioned JSONB config per tenant)
- `003_run_records.sql` — short-TTL `run_records` (72h default) + `webhook_dlq`
- `004_usage_session_tags.sql` — `usage_events` with `session_tag`, `user_tag`, `config_version`, `degraded`

---

## 11. Testing, Benchmarks & Conformance

```powershell
# Run all unit tests + client conformance suite
go test -v ./...

# Run conformance tests specifically
go test -v ./docs/conformance

# Run deterministic ATS benchmark
go test -bench=BenchmarkRunATSChecks ./internal/tools
```

For full client integration details and schema recommendations, see [docs/client-integration-guide.md](docs/client-integration-guide.md) and [docs/openapi.yaml](docs/openapi.yaml).
