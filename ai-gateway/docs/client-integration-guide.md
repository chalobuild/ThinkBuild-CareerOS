# Client Integration Guide (`ai-gateway`)

## 1. Core Model: Client-Owned History
The `ai-gateway` stores **zero chat history at rest**. Your backend stores:
- `sessions` and `messages` (ordered by `seq`)
- `resume_versions` (with `version_id` and `content_hash`)
- `pinned_artifacts` (`review_report` + its HMAC `signature` returned in `store_hints.artifacts_to_store`)
- `confirmed_facts` (approved by the user from `store_hints.candidate_facts`)

## 2. Authentication & Headers
- `X-API-Key: <tenant-secret>` (or `Authorization: Bearer <tenant-secret>`)
- `Idempotency-Key: <unique-turn-id>` on `POST /v1/chat/turn` so retries never double-bill
- Optional `?adapter=openai-chat` if your client speaks the OpenAI chat format

## 3. Recommended Turn Flow
1. Call `GET /v1/capabilities` at startup to inspect limits (`max_context_tokens`, `max_message_chars`).
2. Send `POST /v1/chat/turn` with `options.action = "analyze"` when a student uploads a resume; store the signed `review_report` from `store_hints.artifacts_to_store`.
3. On subsequent chat turns, attach `pinned.resume`, `pinned.report` (including its `signature`), active `facts`, `history.summary`, and the recent `history.messages` window.
4. When `store_hints.summary_recommended` is `true`, call `POST /v1/chat/summarize` and store the signed summary for future turns.
5. For large resumes, enable `history.source = "hashref"` so turn 2+ only sends `pinned.resume.hash`.

## 4. Local Postgres + Redis
```powershell
docker compose up -d
```
Migrations in `migrations/001_init.sql` through `004_usage_session_tags.sql` auto-apply on first boot.
