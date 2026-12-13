# Stateless Context Engine: Development Plan (Client-Owned Chat History)

> Replaces `chat-sessions-development-plan.md`. Each client stores its own chat history in its own database. The `ai-gateway` stays stateless: it builds context, calls models, verifies output, and returns results. **Everything that could vary between clients or change in future is configuration or a plug-in seam, not hard-coded behavior.**

---

## 1. Objectives

1. Support multiple clients, each owning chat data in its own database (any technology).
2. Gateway holds **no chat history at rest**: stateless, fault tolerant, small privacy footprint.
3. Keep long chats accurate: pinned structured state, curated context, grounding verification.
4. Be **configurable and adaptable** so new integration needs (formats, auth, privacy rules, limits, delivery methods) are handled by configuration or adapters, not code rewrites.
5. Keep cost low: small curated context, cheap models for housekeeping, no wasted caching.
6. Make onboarding a new client mostly documentation plus a conformance test.

### Non-goals (this plan)
- Gateway-side session storage or session CRUD
- Direct connections from the gateway into client databases
- Vector search over history
- Multi-region replication

---

## 2. Design Principles

| Principle | Meaning |
|---|---|
| **Stateless gateway** | No sessions, messages, or locks stored. Only usage metadata and short-lived run records. |
| **Client owns data** | Clients persist history, summaries, facts, reports. The gateway returns what to store. |
| **Chat is not the source of truth** | Resume, report, JD, and confirmed facts arrive as structured pinned state each turn. |
| **Numbers never come from the model** | Scores come from deterministic checks and signed reports, never model memory. |
| **Everything variable is config** | Behavior differences live in layered, validated, versioned configuration. |
| **Plug-in seams at every integration boundary** | Strategy interfaces for history source, auth, redaction, delivery, providers, verification. |
| **Versioned contract, never break clients** | Additive changes by default; explicit versions and deprecation windows. |
| **Fail safe, degrade gracefully** | Every optional feature has a defined fallback when it fails or is disabled. |
| **Untrusted input everywhere** | Client-supplied history is data, never instructions. |
| **Observable per tenant** | Every config decision and degradation is visible in metrics and response metadata. |

---

## 3. Target Architecture

```text
Client Backend ──(HTTPS, API key / signed token)──► Gateway
                                                     │
 ┌───────────────────────────────────────────────────▼───────────────────────────┐
 │ 1. Edge: auth strategy → rate limit → size caps → request ID                  │
 │ 2. Contract layer: version negotiation → request adapter (tenant format map)   │
 │ 3. Config resolver: global → tenant → plan → per-request (bounded overrides)  │
 │ 4. Validation + trust boundary (roles, sizes, signatures, staleness)          │
 │ 5. Context engine: history-source strategy → redact → budget → prompt layout  │
 │ 6. Orchestrator: chat turn | workflow | summarize | extract | title           │
 │ 7. gateway.Provider decorator stack (existing: cache*, fallback, breaker,     │
 │    retry) *cache bypassed for chat                                            │
 │ 8. Verifier pipeline (pluggable checks, per-tenant strictness)                │
 │ 9. Response builder: reply + usage + context_stats + store_hints              │
 │ 10. Delivery strategy: sync | SSE | polling | signed webhook                  │
 └───────────────────────────────────────────────────────────────────────────────┘
        │                    │                         │
     Redis (idempotency,   Postgres (tenant config,    LLM providers
     short TTL caches,     run records w/ TTL,         (Gemini, Model Garden, ...)
     usage counters)       usage_events)
```

### Package layout

```text
internal/
├── contract/             # versioned request/response types, validation, version negotiation
│   ├── v1/
│   └── adapters/         # per-tenant request/response adapters (e.g. OpenAI-style messages)
├── tenantcfg/            # config model, layered resolver, validation, hot reload, audit
├── contextengine/
│   ├── builder.go        # budget, window, prompt layout
│   ├── sources/          # history-source strategies: inline, callback, hashref
│   ├── redaction/        # pluggable redaction policies
│   ├── tokens.go         # token counting (approx + provider-reported)
│   └── layout/           # prompt templates per profile (versioned)
├── operations/           # chat turn, summarize, extract facts, title, workflow-dispatch
├── verify/               # verifier pipeline + checks (quotes, invented content, score integrity)
├── artifacts/            # HMAC-signed report/artifact signing and verification
├── delivery/             # sync, SSE, polling, signed webhooks (retry, DLQ)
├── authn/                # auth strategies: api-key, signed-token (JWT/HMAC), mTLS (later)
├── compat/               # compatibility shims, deprecation tracking
├── flags/                # feature flags and kill switches
└── (existing) api/, gateway/, store/, tools/, workflows/
docs/
├── openapi.yaml
├── client-integration-guide.md
├── reference-client-schemas.md      # suggested tables/collections (Postgres, MySQL, Mongo)
└── conformance/                     # client conformance test kit
migrations/
├── 002_tenant_config.sql
├── 003_run_records.sql
└── 004_usage_session_tags.sql
```

---

## 4. The Configurability Strategy (core of this plan)

The goal is that a future integration problem is solved by changing configuration, adding an adapter, or flipping a flag, not by editing core logic.

### 4.1 Layered configuration

Resolved in this order (later wins, within bounds):

1. **Global defaults** (code + env)
2. **Plan/tier profile** (e.g. free, standard, enterprise)
3. **Tenant config** (stored in Postgres, editable via admin API)
4. **Per-request overrides** (allowed keys only, clamped to tenant maximums)

Rules:
- Every config key has a type, default, min/max, and a **"tenant-overridable / request-overridable"** flag.
- Config is validated on write (reject invalid before it goes live).
- Config is **versioned**: each change creates a new version with author and timestamp; rollback is one call.
- Hot reload: instances refresh config on a short interval or via Redis pub/sub invalidation, with last-known-good fallback if the store is unreachable.
- The resolved config and its version ID are returned in response metadata (`config_version`) for debugging.
- **Dry-run / shadow mode:** a new config can run in shadow (computed and logged, not applied) before activation.

### 4.2 Configuration catalog (initial)

| Area | Keys (examples) |
|---|---|
| **Contract** | accepted API versions, request adapter ID, response adapter ID, strict vs lenient validation, unknown-field policy |
| **Auth** | allowed strategies, key rotation windows, token TTL, IP allowlist |
| **History source** | `inline` (default), `callback`, `hashref`; fallback source; max inline bytes |
| **Context** | max context tokens, recent window size, summary threshold, prompt layout profile/version, reminder text on/off |
| **Models** | allowed models, default per operation (chat, summarize, title, extract, verify), fallback chain, temperature caps |
| **Cost** | daily/monthly token and dollar caps, per-session cap (by opaque session tag), on-limit behavior (reject, downgrade model, queue) |
| **Privacy** | redaction policy ID and rules, fields never logged, response cache on/off, cache TTL, data-residency provider restrictions, provider retention flags |
| **Verification** | enabled checks, strictness (warn, retry, block), retry count, fallback message |
| **Operations** | summaries on/off, fact extraction on/off, title generation on/off, workflow actions allowed |
| **Delivery** | modes allowed, webhook URL, signing secret ID, retry schedule, timeout, payload version |
| **Limits** | RPM, concurrent requests, max request bytes, max message chars, streaming on/off |
| **Compat** | compatibility flags for legacy behaviors (see section 5) |
| **Observability** | sampling rate, extra metric labels, debug-info level in responses |

### 4.3 Plug-in seams (strategy interfaces)

Each integration boundary is an interface with a registry, selected by config:

| Seam | Implementations now | Future examples |
|---|---|---|
| **HistorySource** | inline, hashref cache | callback to client endpoint, object-store pointer (signed URL) |
| **AuthStrategy** | API key (SHA-256), signed short-lived token | OAuth client credentials, mTLS |
| **RequestAdapter / ResponseAdapter** | native v1 | OpenAI-compatible, client-specific mappings |
| **RedactionPolicy** | email/phone mask | names, addresses, IDs, locale-specific rules, none |
| **Verifier check** | quote match, invented content, score integrity, schema | custom domain checks per tenant |
| **DeliveryStrategy** | sync, SSE, polling, webhook | message queue, client pull |
| **ProviderRouter** | Gemini, Model Garden | more providers, region-pinned providers |
| **TokenCounter** | approximate, provider-reported | model-specific tokenizers |
| **PromptLayout** | `resume-chat/v1` | per-product or per-tenant layouts (versioned) |

Adding a new need means writing one implementation and enabling it in config.

### 4.4 Capability discovery

`GET /v1/capabilities` returns, for the calling tenant, the supported API versions, enabled operations, limits, models, verification options, delivery modes, and config version. Clients (and SDKs) adapt automatically and fail early with clear messages instead of mysterious errors.

### 4.5 Feature flags and kill switches

- Flags per feature, per tenant, with percentage rollouts.
- **Global kill switches** for risky components (e.g. summarization, a specific verifier, a provider, webhooks). Triggering one degrades gracefully per section 8.
- Flags and switches are audited and visible in metrics.

### 4.6 Config governance

- Admin API with role-based access and audit log (who changed what, when, from/to).
- Config diff and rollback.
- Config tests: every config change is validated against a **simulation suite** (replay recorded request fixtures, compare output and cost) before activation.
- Configuration as code option: tenant config in version control, applied through the admin API.

---

## 5. Contract Design and Evolution

### 5.1 Versioned envelope

- Version in path (`/v1/...`) plus optional `X-Contract-Version` for minor revisions.
- **Additive-only changes within a version.** New fields are optional; unknown request fields follow the tenant's policy (`ignore`, `warn`, `reject`).
- Deprecation policy: announce, flag in response headers (`Deprecation`, `Sunset`), track per-tenant usage of deprecated features in `compat/`, remove only after the window and zero usage.
- Compatibility flags let a tenant pin legacy behavior without blocking everyone else's upgrades.

### 5.2 Chat turn request (conceptual)

```text
POST /v1/chat/turn
Headers: Authorization, Idempotency-Key, X-Contract-Version (optional)

{
  "session_tag": "opaque-client-id",       // cost attribution only, never a lookup key
  "user_tag":    "opaque-client-id",
  "message":     { "content": "...", "client_message_id": "..." },
  "history": {
    "source": "inline",                    // inline | hashref | callback (per tenant config)
    "messages": [ { "seq": 41, "role": "user|assistant", "content": "...", "id": "..." } ],
    "summary":  { "covers_up_to_seq": 30, "data": { ... }, "signature": "..." }
  },
  "pinned": {
    "resume":  { "version_id": "v3", "text": "..." },        // or { "hash": "..." } for hashref
    "report":  { "for_resume_version": "v3", "payload": {...}, "signature": "..." },
    "job_description": { "text": "..." }
  },
  "facts": [ { "id": "...", "text": "...", "kind": "statement|correction" } ],
  "options": { "stream": false, "action": "chat|analyze|improve", "overrides": { ... } }
}
```

### 5.3 Chat turn response (conceptual)

```text
{
  "reply": { "content": "...", "id": "..." },
  "usage": { "model": "...", "tokens_in": 0, "tokens_out": 0, "cost": 0.0 },
  "verification": { "passed": true, "checks": [ { "name": "...", "result": "..." } ] },
  "context_stats": { "included": {...}, "trimmed": {...}, "stale_ignored": [...], "budget": {...} },
  "store_hints": {
     "summary_recommended": false,
     "new_summary": null,
     "suggested_title": null,
     "candidate_facts": [],
     "artifacts_to_store": [ { "kind": "review_report", "payload": {...}, "signature": "..." } ]
  },
  "meta": { "request_id": "...", "config_version": 12, "contract_version": "1.3", "degraded": [] }
}
```

`meta.degraded` lists any fallbacks used (e.g. `summary_skipped`, `verifier_disabled_by_killswitch`, `fallback_model_used`), so clients and dashboards see issues instead of guessing.

### 5.4 Other stateless operations

| Endpoint | Purpose |
|---|---|
| `POST /v1/chat/turn` | Chat turn (sync or `stream`) |
| `POST /v1/chat/summarize` | Produce or regenerate a structured summary from supplied raw messages |
| `POST /v1/chat/extract` | Candidate facts and title from supplied messages |
| `POST /v1/workflows/{name}/runs` | Existing async/sync workflows (optionally accepts `session_tag`) |
| `GET /v1/runs/{id}`, `/events` | Existing run status and SSE (short-TTL records) |
| `GET /v1/capabilities` | Tenant-specific capabilities and limits |
| `POST /v1/verify` | Optional: verify a reply against supplied pinned state |
| `POST /v1/context/preview` | Dry-run: returns context_stats and the token plan without calling a model (great for integration debugging) |
| `GET /v1/artifacts/verify` | Check a signed artifact's authenticity |

Existing endpoints (`/v1/generate`, workflows, runs, metrics, health) remain.

---

## 6. Trust Boundary and Security

Client-supplied history is untrusted:

- **Role validation:** only `user` and `assistant` accepted from clients; `system` and `tool` messages are added by the gateway only (configurable allowance for trusted tenants).
- **Signed artifacts:** reports and summaries generated by the gateway carry an HMAC (key per tenant or global with key ID for rotation). Pinned reports without a valid signature are treated as unverified user text, never as authoritative scores.
- **Delimiters and layout:** untrusted content always wrapped; system rules separate; end-of-context reminder.
- **Injection hardening:** verification layer is the backstop, not the prompt alone.
- **Size and shape limits:** max bytes, max messages, max message chars, nesting depth; reject early with clear errors.
- **Auth:** API keys hashed; support key rotation with overlapping validity; optional short-lived signed tokens for frontends so long-lived keys never reach browsers; IP allowlists per tenant.
- **Tenant isolation:** cache keys, rate limits, usage counters, and config all namespaced by tenant; negative tests prove no cross-tenant leakage.
- **Logging:** never log message bodies, resume text, or summaries; log IDs, sizes, token counts, config version. A test asserts handlers don't log content.
- **Provider data handling:** configure providers with training/retention disabled where available; per-tenant provider restrictions for residency needs; document this for clients.

---

## 7. Context Engine and Anti-Hallucination (unchanged principles, stateless delivery)

### 7.1 Prompt layout (profile `resume-chat/v1`, versioned)

```text
[1] System rules + rubric               (stable prefix → provider prompt caching)
[2] Pinned state, labeled and versioned (resume vN, verified report for vN, JD)
[3] Active facts and corrections
[4] Structured summary                  (lower authority than pinned state)
[5] Recent messages                     (only those the client marked/complete; excluded ones omitted)
[6] Latest user message
[7] Short rule reminder                 (end-of-context)
```

### 7.2 Budgeting
Priority: system rules, pinned state, latest message, facts, summary, recent window. Pinned state is never silently truncated: either the config permits trimming report detail, or the request fails with a clear `context_too_large` error that includes `context_stats`.

### 7.3 Verification pipeline (pluggable)
Checks run in configured order with per-tenant strictness (`warn`, `retry`, `block`): evidence-quote matching, invented-content detection (numbers, tools, company names vs resume + facts), score integrity vs verified report, schema validation, stale-version guard. Failures retry once then return the configured safe fallback message. All outcomes appear in `verification` and metrics.

### 7.4 Stateless summaries
Client sends previous summary + messages since `covers_up_to_seq`; gateway returns a new structured summary (decisions, confirmed facts, open questions, preferences, topics). A `regenerate_from_raw` option lets clients periodically send a larger raw slice to avoid drift. Summaries never include pinned documents.

### 7.5 Facts
Gateway returns candidate facts; client confirms and stores; active facts are sent back each turn.

---

## 8. Resilience and Degradation Matrix

Every optional component has a defined fallback, configurable per tenant:

| Failure / switch | Default behavior | Visible as |
|---|---|---|
| Redis down | Skip cache, skip idempotency dedupe with warning, fail open on rate limit (existing) | `meta.degraded: redis_unavailable` |
| Tenant config store unreachable | Use last-known-good in-memory config | `degraded: config_stale` |
| Primary provider failing | Circuit breaker, fallback provider (existing) | `degraded: fallback_model_used` |
| All providers failing | Return 503 with retry hints; optional queue-and-webhook for async operations | error code |
| Summarizer failing | Skip summary, use bigger window within budget | `degraded: summary_skipped` |
| Verifier failing/timeouts | Per config: pass with warning, or block | `degraded: verifier_skipped` |
| Webhook delivery failing | Retries with backoff, then dead-letter queue; polling still works | delivery metrics |
| Context too large | Error with `context_stats`, or configured trimming | error `context_too_large` |
| Tenant over budget | Reject, downgrade model, or queue (per config) | error or `degraded: downgraded` |
| Kill switch active | Feature disabled cleanly | `degraded: <feature>_disabled` |

---

## 9. Risk Register for Client Integration (and how config/plug-ins absorb each)

| Risk | Absorbed by |
|---|---|
| A client uses a different message format | Request/response adapters selected by tenant config |
| A client can't resend large documents each turn | `hashref` history source (short-TTL content-addressed cache) or signed-URL source |
| A client can't restructure its API to send summaries | Server-assisted modes: `summarize` endpoint, or a callback history source |
| Data-residency or no-third-party rules | Per-tenant provider restrictions, cache off, provider retention flags |
| Different PII definitions | Pluggable redaction policies per tenant |
| Different quality/strictness needs | Per-tenant verifier strictness and check selection |
| Different cost sensitivity | Per-tenant model allowlists, budgets, on-limit behavior |
| Frontend must call directly | Short-lived signed tokens and strict CORS/origin config |
| Webhook endpoints unreliable or slow | Configurable retry schedule, timeouts, DLQ, polling fallback |
| Legacy clients after contract changes | Contract versions, compat flags, deprecation tracking |
| Provider outage or policy change | Provider router config, fallback chains, kill switches |
| Model behavior changes after a provider update | Pinned model versions in config, evaluation suite gating, rollback of config |
| New domain (not resumes) | Prompt layout profiles and operation plug-ins |
| Ordering or duplicate delivery from clients | Idempotency keys; client-owned sequencing documented in the contract |
| Burst traffic from one client | Per-tenant rate limits, concurrency caps, load shedding |
| Misconfiguration breaks a tenant | Validation, simulation suite, shadow mode, versioned rollback |
| Unknown future problems | Plug-in seams, flags, kill switches, capability discovery, telemetry showing where friction occurs |

Review this register each quarter and after every onboarding. New risks become entries plus a config key, adapter, or flag.

---

## 10. Data the Gateway Still Stores

| Store | What | Retention |
|---|---|---|
| Postgres `tenant_config` (+ versions, audit) | Tenant settings and history of changes | Indefinite |
| Postgres `usage_events` | Tenant, opaque tags, model, tokens, cost, latency, flags, config version. **No content.** | Policy-based (e.g. 13 months) |
| Postgres `run_records` | Async workflow status and results as a transient mailbox | Short TTL (e.g. 24 to 72 hours) |
| Redis | Idempotency keys, rate limits, usage counters, hashref content cache, config pub/sub | TTLs in minutes to hours |
| Webhook DLQ | Failed deliveries | Short TTL, then purge |

Run records can contain resume-derived reports, so they follow the short TTL and tenant-level toggles (for example "do not retain results; deliver by webhook only").

---

## 11. Development Phases

### Phase 0: Preparation and decisions (1 day)
- [ ] Confirm what `Provider.Generate` accepts today (string vs role-tagged messages)
- [ ] Decide D1 to D6 (section 15)
- [ ] Add Postgres dependency, migrations tooling, Docker Compose (Postgres, Redis)
- [ ] Draft `docs/openapi.yaml` skeleton and decide on the v1 envelope

### Phase 1: Multi-turn foundation (1.5 to 2 days)
- [ ] Extend provider request type to role-tagged messages; update Gemini and Model Garden mappings
- [ ] Cache bypass flag in `CacheProvider`; namespace cache keys by tenant
- [ ] Token counter interface with approximate implementation
- **Exit:** multi-turn provider calls work; tests cover message mapping and cache bypass

### Phase 2: Contract layer and validation (2 to 3 days)
- [ ] Versioned types in `contract/v1`, strict validation, size caps, unknown-field policy
- [ ] Request/response adapter interface; native adapter; OpenAI-style adapter as proof
- [ ] Error model with stable error codes
- [ ] `GET /v1/capabilities` and `POST /v1/context/preview`
- **Exit:** clients can discover capabilities and dry-run context building; adapters switchable by test config

### Phase 3: Tenant configuration system (3 to 4 days)
- [ ] Config schema (types, defaults, bounds, overridable flags) and validation
- [ ] Layered resolver (global, plan, tenant, request-clamped)
- [ ] Postgres `tenant_config` with versions and audit; admin API with RBAC
- [ ] Hot reload with last-known-good fallback; Redis invalidation
- [ ] Rollback, diff, shadow mode
- [ ] Feature flags and kill switches
- **Exit:** changing a tenant's context size, model allowlist, or verifier strictness takes effect live and is reversible

### Phase 4: Stateless chat turn (3 to 4 days)
- [ ] Context engine: history-source strategy (inline first), budget, prompt layout profile `resume-chat/v1`
- [ ] Trust boundary: role validation, delimiters, staleness handling
- [ ] Operations: chat turn (sync and SSE), response with `context_stats`, `usage`, `meta`
- [ ] Idempotency in Redis with TTL
- **Exit:** a client can run a full multi-turn chat by sending context each turn; any instance can serve any turn

### Phase 5: Signed artifacts and workflow integration (2 to 3 days)
- [ ] HMAC signing with key IDs and rotation; `artifacts/verify`
- [ ] Reviewer/improver accept pinned resume and signed report; return artifacts in `store_hints`
- [ ] Chat actions (`analyze`, `improve`) dispatch workflows
- [ ] Resume version staleness handling
- **Exit:** upload once, review, improve in chat; tampered reports are rejected

### Phase 6: Verification pipeline (3 to 4 days)
- [ ] Verifier interface and pipeline with per-tenant strictness
- [ ] Quote matching, invented-content detection, score integrity, schema validation
- [ ] Retry-once policy and safe fallback messages
- [ ] Metrics for failures per check
- **Exit:** golden-set faithfulness thresholds met

### Phase 7: Stateless summaries, facts, titles (2 to 3 days)
- [ ] `summarize` operation (incremental and regenerate-from-raw), structured schema
- [ ] `extract` for candidate facts and titles (cheap model route)
- [ ] `summary_recommended` hints in turn responses
- **Exit:** 100-turn client-simulated sessions stay within budget and accuracy thresholds

### Phase 8: Delivery strategies and async hardening (2 to 3 days)
- [ ] Postgres `run_records` with TTL cleanup; replace `MemoryRunStore`
- [ ] Signed webhook delivery: retries, backoff, timeouts, DLQ
- [ ] Polling and SSE retained; tenant delivery config
- **Exit:** results reach clients reliably even when webhooks flake

### Phase 9: Alternative history sources and auth strategies (2 to 3 days)
- [ ] `hashref` source (content-addressed short-TTL cache) for large documents
- [ ] Optional `callback` source with timeouts, circuit breaker, signed requests
- [ ] Signed short-lived tokens for frontend use; key rotation overlap
- **Exit:** a client with constraints (large docs, frontend calls) can integrate through config only

### Phase 10: Privacy, observability, hardening (2 to 3 days)
- [ ] Pluggable redaction policies and per-tenant provider restrictions
- [ ] No-content-logging test; retention jobs for usage and run records
- [ ] Per-tenant metrics and dashboards (turns, latency, cost, degraded reasons, verification failures, deprecations)
- [ ] Load tests, failure injection (Redis down, config store down, provider mid-stream failure, webhook failures)
- [ ] Simulation suite for config changes in CI
- **Exit:** failure matrix in section 8 verified by tests

### Phase 11: Client enablement (2 to 3 days, can start earlier)
- [ ] Finalize OpenAPI, integration guide, reference schemas (Postgres, MySQL, MongoDB)
- [ ] Conformance test kit clients run against a sandbox tenant
- [ ] Optional thin SDKs (Go, TypeScript, Python)
- [ ] Onboarding checklist and sandbox environment
- **Exit:** onboarding a new client needs configuration and the conformance kit, not gateway code changes

**Rough total:** about 25 to 34 working days for one developer. Phases 1 to 4 deliver a working stateless multi-turn chat in roughly 10 to 13 days; Phase 3 (config system) is the main investment that protects you against future integration surprises.

---

## 12. Testing Strategy

| Level | What |
|---|---|
| **Unit** | config resolver and bounds, context builder, adapters, verifiers, signing, redaction |
| **Contract tests** | golden request/response fixtures per contract version; backward-compatibility checks in CI |
| **Adapter tests** | every adapter round-trips fixtures |
| **Config simulation** | replay recorded fixtures against a candidate config; compare output, cost, and degradation; gate activation |
| **Security tests** | cross-tenant isolation, forged assistant/system messages, tampered artifacts, oversized payloads, no content in logs |
| **Resilience** | failure injection per section 8 matrix; `-race` |
| **Integration** | Postgres and Redis via Docker Compose; two-instance alternating turns |
| **Conformance kit** | client-facing tests against a sandbox tenant |
| **Quality evaluation** | synthetic 30 to 100 turn sessions, needle tests, faithfulness, score consistency, stale-report behavior; gate on prompt, model, or config changes |

---

## 13. Observability

Per-tenant labels (bounded cardinality) on:
- `ai_gateway_chat_turns_total`, `..._errors_total`
- `ai_gateway_degraded_total{reason=...}`
- `ai_gateway_verification_failures_total{check=...}`
- `ai_gateway_context_tokens` and trimmed counts
- `ai_gateway_config_version` and config change events
- `ai_gateway_deprecated_feature_usage_total{feature=...}`
- `ai_gateway_webhook_deliveries_total{status=...}`
- `ai_gateway_cost_dollars_total`

Every response includes `request_id`; logs carry IDs, sizes, token counts, and config version only.

---

## 14. Operational Playbook (so surprises are handled by switches, not deploys)

| Situation | Action |
|---|---|
| New client has unusual format | Write adapter or mapping; enable via tenant config; add fixtures |
| Provider incident | Change fallback chain or flip provider kill switch |
| Quality regression after model update | Pin previous model version in config; run evaluation suite |
| Client's payloads too large | Switch tenant to `hashref` or raise limit within bounds |
| Webhook endpoint down | Switch tenant to polling; DLQ replay later |
| Cost spike | Lower caps, downgrade model policy, enable stricter limits per tenant |
| Compliance request | Disable response cache, restrict providers, tighten retention for that tenant |
| Bad config change | Rollback to previous version |
| Risky feature misbehaves | Kill switch globally or per tenant |
| Contract change needed | New version, compat flags, deprecation tracking |

---

## 15. Open Decisions

| # | Decision | Recommendation |
|---|---|---|
| **D1** | Who calls the gateway: client backends or frontends? | Backends by default; signed short-lived tokens available for frontends |
| **D2** | How to deliver client history | `inline` first; `hashref` and `callback` as config-selected strategies |
| **D3** | Redaction: store originals on the client side, send redacted to model | Yes; per-tenant redaction policies |
| **D4** | Facts: gateway only suggests, client confirms and stores | Yes |
| **D5** | Config storage and admin UX | Postgres plus admin API first; config-as-code later |
| **D6** | SDKs now or later | Conformance kit and OpenAPI first; SDKs after the first two clients |
| **D7** | Signing key management | Key IDs with rotation; secret manager for keys |
| **D8** | Run record retention default | 24 to 72 hours with per-tenant "no retention, webhook only" option |

---

## 16. Risks of This Plan Itself

| Risk | Mitigation |
|---|---|
| **Over-engineering configuration** | Build the config system in Phase 3 but only add keys when a phase needs them; the catalog in section 4.2 is a target, not a day-one requirement |
| **Plug-in seams with only one implementation** | Keep seams thin; justify each with a real second case (adapter, hashref, token strategy) |
| **Config sprawl makes behavior hard to reason about** | `meta.config_version`, `context/preview`, simulation suite, dashboards |
| **Contract complexity slows clients** | Sensible defaults, capability discovery, SDKs later, conformance kit |
| **Payload size and latency for clients** | Window plus summary guidance, `hashref`, `context/preview` for tuning |
| **Signing key compromise** | Key IDs, rotation, short validity for tokens |

---

## 17. Definition of Done

- [ ] All phase exit criteria met
- [ ] `go test -race ./...` green; contract, security, and resilience suites pass
- [ ] Two gateway instances alternately serve turns of the same client session with no shared chat state
- [ ] A new fixture client with a different message format integrates through an adapter and config only
- [ ] A client with large documents integrates via `hashref` through config only
- [ ] Every failure in the section 8 matrix is exercised by a test and visible in `meta.degraded` and metrics
- [ ] Config changes are validated, simulated, versioned, and reversible; kill switches verified
- [ ] No message or resume content appears in logs (automated check)
- [ ] OpenAPI, integration guide, reference schemas, conformance kit published; sandbox tenant live

---

## 18. Suggested First Steps

1. Check whether `Provider.Generate` takes a string or role-tagged messages.
2. Settle D1 to D4 (mainly: backends or frontends, and how clients will send history).
3. Start Phase 1, then draft the OpenAPI envelope early, because the contract is the thing every client depends on and the hardest to change later.