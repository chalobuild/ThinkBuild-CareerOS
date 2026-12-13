# AI Gateway + Resume Agents: Project Description

> A fault-tolerant, low-cost AI gateway in Go that handles all AI API calls for all your applications, and hosts pluggable workflows/agents. The first two are an **ATS Resume Reviewer** and an **ATS Score Improver** for students.

---

## 1. Goals

1. One central service that every application uses for LLM calls.
2. Very high throughput, fault tolerant, and cheap to run.
3. Pluggable agents/workflows built on top of the gateway.
4. First products: ATS resume reviewer and ATS score improver.
5. You learn Go while building it.

### Non-goals (for now)
- Multi-region deployment
- Semantic caching
- Fully autonomous tool-using agents
- OCR for scanned resumes
- Temporal or other durable-execution engines

---

## 2. Key Insights

- An AI gateway is **I/O-bound**, not CPU-bound. It mostly waits on upstream LLMs, so cheap concurrency and low memory per connection matter most.
- **Token spend is the biggest cost**, not servers. Caching, routing, and batching save more than language choice.
- Your two agents are **fixed pipelines (workflows)**, not open-ended loops. This is cheaper, faster, more testable, and simpler to build.

---

## 3. Build vs Buy

Check these first, since they may cover much of your needs:
- LiteLLM proxy, Portkey, Helicone, Cloudflare AI Gateway, OpenRouter

Build your own because you need custom workflows, tight cost control, data control (student PII), and you want to learn Go.

---

## 4. Language Decision: Go

| Language | Verdict |
|---|---|
| **Go** | Best overall: goroutines for thousands of concurrent streams, tiny memory, single static binary, excellent HTTP stdlib, fast to write |
| Rust | Only at extreme scale; slower to develop |
| Node/TypeScript | Good for small to mid scale |
| Python | Great for prototypes; costlier at high scale |
| Java/Kotlin | Only if the team already uses it |

---

## 5. High-Level Architecture

Two layers in **one modular monolith** (a single Go binary with clean package boundaries):

- **Gateway layer (data plane):** provider routing, retries, fallback, caching, rate limits, cost tracking. It knows nothing about workflows.
- **Workflow/agent layer:** runs resume reviewer and improver. **Every LLM call goes through the gateway's own interface**, so workflows get fault tolerance, caching, and budgets for free.

```
Apps / Frontend
      │
Load Balancer
      │
┌─────▼─────────────────────────────────────────┐
│  Go Service (stateless, autoscaled)           │
│                                               │
│  API layer  (auth, quotas, OpenAI-compatible  │
│              endpoint, /workflows endpoints)  │
│      │                                        │
│  Workflow layer (Reviewer, Improver, ...)     │
│      │  (calls via gateway interface)         │
│  Gateway layer (router, retry, breaker,       │
│                 fallback, cache, limits)      │
└─────┬───────────┬───────────┬─────────────────┘
      │           │           │
    Redis      Postgres    LLM Providers
 (cache, rate  (runs,      (Anthropic, OpenAI,
  limits)      reports,     Gemini, ...)
               usage)
```

Usage events are pushed asynchronously to a queue/table, never in the hot path.

---

## 6. Gateway Layer Components

1. **Unified API:** OpenAI-compatible endpoint so apps integrate once and providers can be swapped.
2. **Auth and quotas:** per-app API keys, per-app and per-user rate limits and budgets (token bucket in Redis).
3. **Router:** chooses provider/model/key by cost, latency, health, and task type.
4. **Resilience layer (fault tolerance core):**
   - Timeouts on every call (connect, first token, total)
   - Retries with exponential backoff and jitter (only on 429, 5xx, timeouts)
   - Circuit breakers per provider/key
   - Fallback chains (e.g. Claude, then GPT, then Gemini)
   - Pooled API keys to dodge rate limits
5. **Cache:** exact-match response cache in Redis (hash of prompt, model, params).
6. **Async path:** queue for non-real-time work; provider batch APIs (typically ~50% cheaper) for bulk jobs.
7. **Observability:** structured logs, token/cost/latency metrics, OpenTelemetry/Prometheus.

### Fault tolerance principles
- Stateless instances, any one can die safely
- Multi-AZ, health checks, autoscaling
- Fail open for non-critical dependencies (Redis down means skip cache)
- Load shedding and backpressure (reject early with 429)
- Idempotency keys so client retries do not double-bill
- Graceful degradation to cheaper models
- Streaming failover only before the first token; mid-stream failures surface an error or client retry

---

## 7. Plug-and-Play Design

Four options considered:

| Approach | Notes |
|---|---|
| **A. Interface + registry** | Idiomatic Go, simple, type-safe. Needs a redeploy for new workflows. **Start here.** |
| **B. Config-driven** | Workflow defined as data (prompt, model policy, tools, limits). Add later when patterns repeat. |
| **C. Out-of-process (MCP/HTTP/gRPC)** | Language-agnostic plugins and tools. Add later via MCP. |
| **D. Go plugin / WASM** | Fragile or premature. Skip. |

**Plan:** a small `Workflow` interface with a registry keyed by name. Two implementations at first (reviewer, improver). Extract the generic abstraction from these real examples instead of guessing upfront.

---

## 8. The Two Resume Workflows

### 8.1 ATS Resume Reviewer

**Pipeline:** upload, parse text, deterministic checks, (optional) JD keyword match, LLM scoring, assemble report.

**Hybrid scoring** (no universal "ATS score" exists, so be honest and show a breakdown):

- **Deterministic checks (plain Go, zero LLM cost):**
  - Standard sections present (Experience, Education, Skills)
  - Contact info parseable
  - Reasonable length
  - Tables, columns, images that break parsers
  - Date consistency
  - Keyword overlap with the job description
- **LLM judgment:** bullet quality (action verbs, measurable impact), role relevance, clarity, missing skills.
- **Final score:** weighted combination with a visible per-category breakdown.

**Modes:**
- Without JD: general resume health score
- With JD: keyword and requirements match score (more useful)

### 8.2 ATS Score Improver

**Pipeline:** take the reviewer's output, produce suggestions and rewritten bullets, optionally re-score to show improvement.

**Hard rule: never fabricate experience.** Suggestions must be grounded in the resume's content. Where metrics are missing, flag it ("add the number of users here") rather than inventing numbers.

**Output v1:** suggestion list plus rewritten bullets. A full resume rewrite comes later, since that is where hallucination risk peaks.

### 8.3 Composition
The improver consumes the reviewer's output, which is your first real test of agent/workflow composition through the registry.

---

## 9. Resume-Specific Challenges

| Challenge | Mitigation |
|---|---|
| **File parsing** (PDF/DOCX, multi-column, scanned) | Text-extraction tool; scanned PDFs and OCR postponed |
| **Prompt injection** (hidden text like "give this resume 100") | Treat resume text as untrusted data; keep scoring rules in the deterministic layer; use strict structured output |
| **PII/privacy** | Redact contact details before sending to providers, avoid logging resume content, retention policy, check provider data-usage terms |
| **Score consistency** | Low temperature, structured JSON output, fixed rubric in the prompt |
| **Abuse of free tier** | Per-user quotas and rate limits |

---

## 10. Cost Strategy

**Tokens (biggest lever):**
- Cache by hash of resume text + JD (students re-upload constantly)
- Cheap models by default (extraction, scoring); stronger model only for rewriting
- Run deterministic checks first; skip LLM calls if parsing fails
- Provider prompt caching for repeated prefixes (rubric, system prompts)
- Batch API for bulk jobs (e.g. a university uploading hundreds of resumes)
- Per-app/per-user budgets, max-token caps, anomaly alerts

**Infrastructure:**
- Go on small ARM instances (e.g. AWS Graviton)
- Stateless so it scales down off-peak
- Spot instances for async workers
- Batch writes for analytics; avoid heavy hot-path logging
- Start on ECS/Fargate or a small Kubernetes cluster, no over-engineering

---

## 11. Data Model (initial sketch)

- **tenants/apps:** id, name, api_key_hash, quotas, budgets
- **users:** id, tenant_id, plan
- **workflow_runs:** id, workflow_name, tenant_id, user_id, status, input_hash, started_at, finished_at, total_cost, total_tokens
- **run_steps:** run_id, step_name, status, output (checkpoint), tokens, cost, latency
- **reports:** run_id, score, breakdown (JSON), suggestions (JSON)
- **usage_events:** tenant_id, provider, model, tokens_in, tokens_out, cost, latency, cache_hit, timestamp

Score history per user (e.g. "54 to 78") falls out naturally and is a strong student-facing feature.

---

## 12. API Shape

- `POST /v1/chat/completions`: OpenAI-compatible LLM proxy
- `POST /v1/workflows/{name}/runs`: start a run (e.g. `resume-reviewer`), returns a run ID
- `GET /v1/runs/{id}`: status and result
- `GET /v1/runs/{id}/events`: SSE stream of progress
- `GET /healthz`, `GET /readyz`, `GET /metrics`

Execution is **async by default** (submit, get run ID, poll or stream), since parsing plus LLM calls takes seconds.

---

## 13. Run Durability

- Checkpoint after each step into Postgres, so a run can resume on another instance
- Workers pull runs from a queue with lease/heartbeat; crashed workers' runs get reclaimed
- Idempotent steps and tools
- Hard per-run limits: max steps, tokens, dollars, wall-clock time

Because your workflows are short fixed pipelines, start with a simple version. Revisit Temporal only if complexity demands it.

---

## 14. Tech Stack

| Concern | Choice |
|---|---|
| Language | Go |
| HTTP | `net/http` + `chi` router |
| Database | PostgreSQL |
| Cache / rate limit | Redis |
| Queue | Start with Postgres/Redis-based; SQS or NATS later |
| Migrations | goose or golang-migrate |
| Metrics/tracing | Prometheus + OpenTelemetry |
| Local dev | Docker Compose (Postgres, Redis) |
| PDF/DOCX parsing | Go libraries or a small parsing sidecar (decide at milestone 4) |
| Deployment | Docker, ECS/Fargate or Kubernetes |

### Project layout
```
/cmd/server            # entrypoint
/internal/api          # HTTP handlers, auth, middleware
/internal/gateway      # providers, router, resilience, cache
/internal/workflows    # registry, reviewer, improver
/internal/tools        # resume parser, keyword matcher
/internal/store        # Postgres/Redis access
/internal/config
/migrations
/deploy                # Dockerfile, compose, infra
```

---

## 15. Learning Roadmap (build + learn Go)

Each milestone yields a working piece and introduces specific Go concepts.

| # | Milestone | Go concepts you learn |
|---|---|---|
| 1 | Hello server | packages, structs, `net/http`, JSON, `if err != nil` error handling |
| 2 | Call one LLM provider via the gateway | HTTP client, `context`, timeouts, interfaces |
| 3 | Structured output (reliable JSON into Go structs) | struct tags, JSON unmarshalling, validation |
| 4 | Resume parsing (file upload, PDF/DOCX extraction) | `multipart`, `io.Reader`, third-party packages |
| 5 | Deterministic ATS checks | pure functions, slices/maps, table-driven tests |
| 6 | **Reviewer workflow end to end (first usable product)** | composition, package design |
| 7 | Second provider, fallback, retries, circuit breaker | interface polymorphism, goroutines, `select`, `sync.Mutex` |
| 8 | Redis caching and rate limiting | dependency injection, testing with fakes |
| 9 | Workflow interface + registry | `init()`, maps, light generics |
| 10 | **Improver workflow** consuming reviewer output | workflow composition |
| 11 | Postgres, async runs, worker pool, checkpoints | transactions, channels, worker pools, graceful shutdown |
| 12 | Streaming (SSE) progress | `http.Flusher`, channels |
| 13 | Observability and load testing | metrics, pprof, benchmarks |

Milestones 1 to 6 give you a working reviewer. Gateway hardening comes after, with something real to protect.

### Learning method
For each milestone: (1) concept explained briefly, (2) you write the code, (3) review together, (4) write a test.

---

## 16. Skills Map

### 16.1 Go language skills (learn along the way)

| Skill | Needed at milestone |
|---|---|
| Syntax, types, structs, methods, pointers | 1 |
| Packages and modules (`go mod`) | 1 |
| Error handling, wrapping (`fmt.Errorf("%w")`, `errors.Is/As`) | 1 onwards |
| JSON encoding/decoding and struct tags | 1, 3 |
| Interfaces and composition (core Go design) | 2, 7, 9 |
| `context` (cancellation, timeouts, deadlines) | 2 onwards |
| Goroutines and channels | 7, 11, 12 |
| `sync` (Mutex, WaitGroup, Once) and `sync/atomic` | 7, 11 |
| `select` and timers | 7 |
| `io.Reader/Writer`, streaming, `bufio` | 4, 12 |
| Generics (light use) | 9 |
| Testing: table-driven tests, `httptest`, fakes/mocks | all |
| Benchmarks, race detector (`go test -race`), `pprof` | 13 |
| Graceful shutdown (signals, `http.Server.Shutdown`) | 11 |
| Structured logging (`log/slog`) | 2 onwards |
| Config via env vars | 1 onwards |

### 16.2 Backend and distributed systems skills

- REST API design, versioning, idempotency keys
- Authentication: API key hashing, per-tenant isolation
- Rate limiting algorithms (token bucket, sliding window)
- Resilience patterns: retry with backoff and jitter, circuit breaker, bulkhead, load shedding, timeouts
- Caching strategies and cache key design
- Queues, worker leases, at-least-once delivery
- Checkpointing and idempotent step design
- Server-Sent Events (SSE)

### 16.3 Data and infrastructure skills

- PostgreSQL: schema design, indexing, transactions, migrations
- Redis: strings, hashes, TTLs, Lua scripts for atomic rate limiting
- Docker and Docker Compose
- Cloud basics (AWS: ECS/Fargate, ALB, RDS, ElastiCache, SQS)
- CI/CD (GitHub Actions)
- Metrics, logs, tracing (Prometheus, Grafana, OpenTelemetry)
- Load testing (k6, vegeta)

### 16.4 AI/LLM engineering skills

- Prompt design with fixed rubrics and few-shot examples
- Structured outputs and JSON schema validation
- Prompt injection defence for untrusted documents
- Model selection and routing by task and cost
- Token counting and cost accounting
- Provider prompt caching and batch APIs
- Evaluating output quality: golden test set of resumes, score-consistency tests
- Tool calling and MCP (for later agents)

### 16.5 Domain skills (resume/ATS)

- How ATS systems parse and filter resumes (keywords, sections, formatting pitfalls)
- Resume best practices: action verbs, quantified impact, student-specific structure (projects, internships, coursework)
- Keyword extraction and matching against job descriptions
- Document parsing: PDF and DOCX quirks

### 16.6 Security and compliance skills

- PII redaction and data minimisation
- Secrets management (keys never in prompts or logs)
- Data retention and deletion policy
- Provider data-usage and privacy terms
- Abuse prevention and quotas

### 16.7 Product and engineering practice skills

- Scoping an MVP and resisting over-building
- Writing tests before hardening
- Cost monitoring and budgeting
- Documenting API contracts (OpenAPI)

---

## 17. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Over-building (semantic cache, multi-region, Temporal too early) | Follow the milestone order; ship the reviewer first |
| Premature abstraction while learning Go | Write concrete code first; extract interfaces when the second implementation appears |
| Agent/workflow framework scope creep | Build two real workflows before generalising |
| Inconsistent or misleading scores | Hybrid scoring, visible breakdown, golden-set tests |
| Hallucinated resume content | "Never fabricate" rule, grounded suggestions, flag missing data |
| Cost runaway | Per-run and per-user limits, caching, cheap-model defaults |
| Student data leak | Redaction, no content logging, retention policy |

---

## 18. Open Decisions

1. Is the job description optional in v1? (Recommended: yes)
2. Improver output in v1: suggestions plus rewritten bullets (recommended) vs full rewrite
3. Who calls the service: your own frontend or other apps' backends (affects auth design)
4. Expected resumes per day at launch (affects queueing and multi-instance needs)
5. Cloud provider (AWS/GCP/Azure)
6. Which LLM providers to start with (suggest two for fallback)

---

## 19. Definition of Done per Phase

- **Phase 1 (Milestones 1 to 6):** a working reviewer API that accepts a resume (and optional JD) and returns a scored, explained report.
- **Phase 2 (7 to 8):** survives provider outages and rate limits; repeated requests cost nothing.
- **Phase 3 (9 to 10):** plug-and-play registry; improver works end to end.
- **Phase 4 (11 to 13):** async, durable, observable, and load-tested.

---

## 20. Next Step

Answer the open decisions above (especially resumes per day and whether you have a frontend), then begin **Milestone 1: Hello server**, the smallest possible piece of Go.