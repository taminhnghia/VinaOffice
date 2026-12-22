# API Route Matrix — VinaOffice AI (V4.1 Stable Pilot)

Total Vercel Serverless Functions: **12 / 12** (Hobby-plan compatible: 7 dedicated AI files + 2 utils + 2 VN lookups + 1 unified `api/ai/dispatch.ts` handling 28 AI routes + 6 platform routes).

## Summary
- **Express (`server.ts`) `/api/*` routes**: 45
- **Vercel Serverless `/api/ai/*` parity**: **35 / 35** (0 pending migration)
- **CORS Policy**: Wildcard `*` removed from `vercel.json`; strict allowlist via `api/_lib/auth.ts` (`https://vinaoffice.asia`, `https://www.vinaoffice.asia`, `localhost`, `*.run.app`, `ALLOWED_ORIGINS`).
- **Authenticated Callers**: 26 additional frontend `fetch('/api/ai/...')` calls migrated to `authFetch`.
- **Full Schema Details**: See `docs/AI_API_CONTRACTS.md`.

## Dispatched AI Routes (`api/ai/dispatch.ts` + `vercel.json` rewrites)
| Endpoint | Method | Auth Policy | Tier | Rate Limit / min | Unconfigured (`GEMINI_API_KEY` unset) |
| --- | --- | --- | --- | --- | --- |
| `/api/ai/word` | POST | optional_auth | reasoning | 30 | `200 local_fallback` draft outline |
| `/api/ai/word-copilot` | POST | optional_auth | fast | 40 | `200 local_fallback` suggestion |
| `/api/ai/word-proofing` | POST | optional_auth | fast | 35 | `200 local_fallback` spacing & punctuation rules |
| `/api/ai/word-redline` | POST | optional_auth | reasoning | 20 | `200 local_fallback` diff note |
| `/api/ai/word-to-slides` | POST | optional_auth | reasoning | 20 | `200 local_fallback` structured slide split |
| `/api/ai/excel` | POST | optional_auth | fast | 30 | `200 local_fallback` template hint |
| `/api/ai/excel-copilot` | POST | optional_auth | fast | 40 | `200 local_fallback` formula guidance |
| `/api/ai/excel-ocr` | POST | optional_auth | fast | 20 | **`503 CONFIG_REQUIRED`** (`processedByAi: false`) |
| `/api/ai/excel-to-doc` | POST | optional_auth | reasoning | 20 | `200 local_fallback` report skeleton |
| `/api/ai/slides` | POST | optional_auth | reasoning | 25 | `200 local_fallback` 3-slide scaffold |
| `/api/ai/doc-to-slides` | POST | optional_auth | reasoning | 20 | `200 local_fallback` 3-slide scaffold |
| `/api/ai/meeting-minutes` | POST | optional_auth | reasoning | 25 | **`503`** if audio sent; `200 local_fallback` text |
| `/api/ai/meeting-diarize` | POST | optional_auth | audio | 15 | **`503 CONFIG_REQUIRED`** |
| `/api/ai/ocr-extract` | POST | optional_auth | fast | 25 | **`503 CONFIG_REQUIRED`** |
| `/api/ai/batch-invoice-ocr` | POST | optional_auth | fast | 15 | **`503 CONFIG_REQUIRED`** |
| `/api/ai/vat-invoice-scan` | POST | optional_auth | fast | 20 | **`503 CONFIG_REQUIRED`** |
| `/api/ai/id-extract` | POST | optional_auth | fast | 20 | **`503 CONFIG_REQUIRED`** |
| `/api/ai/legal-contract-audit` | POST | optional_auth | reasoning | 15 | `200 local_fallback` keyword audit + disclaimer |
| `/api/ai/email-draft` | POST | optional_auth | fast | 35 | `200 local_fallback` email scaffold |
| `/api/ai/study-assistant` | POST | optional_auth | reasoning | 30 | `200 local_fallback` study outline |
| `/api/ai/voice-to-form` | POST | optional_auth | fast | 25 | `200 local_fallback` field split |
| `/api/ai/chat-to-action` | POST | optional_auth | fast | 35 | `200 local_fallback` action-keyword extraction |
| `/api/ai/weekly-to-monthly` | POST | optional_auth | reasoning | 20 | `200 local_fallback` 3-section summary |
| `/api/ai/support` | POST | optional_auth | fast | 40 | `200 local_fallback` quick feature guide |
| `/api/ai/apex/translate` | POST | optional_auth | fast | 35 | **`503 CONFIG_REQUIRED`** (accepts `text/payload/entries`) |
| `/api/ai/apex/doc-qa` | POST | optional_auth | reasoning | 25 | `200 local_fallback` local excerpt |
| `/api/ai/apex/nl2formula` | POST | optional_auth | fast | 40 | `200 local_fallback` (accepts `query/prompt/question/text`) |
| `/api/ai/apex/slide-apex` | POST | optional_auth | reasoning | 20 | `200 local_fallback` slide scaffold |

## Dedicated Serverless AI Files (7)
`/api/ai/bilingual-contract`, `/api/ai/knowledge`, `/api/ai/phone-scan`, `/api/ai/status`, `/api/ai/transcribe`, `/api/ai/tts`, `/api/ai/tts-stream`.

## Platform & Non-AI Serverless Endpoints
- `GET /api/health` — `version: "4.1.0"`, `commitSha`, `serverlessFunctionCount: 12`, `turn.configured`, `operatingModes`, AI, storage, rate-limit backend, NexoERP status
- `GET /api/storage/status` — honest storage durability & missing env vars
- `POST /api/storage/sign` — authenticated HMAC signed private access token **with strict `isAuthorizedForStorageKey(actorUid, key)` ownership check**
- `GET /api/meet/ice-config` — STUN + optional TURN credentials & mesh limit
- `POST /api/social/upload-media` — durable adapter upload or honest `503 CONFIG_REQUIRED`
- `POST /api/webhooks/nexo-erp` — HMAC-SHA256 + 300s replay check + idempotent queue
- `GET /api/utils/weather`, `GET /api/utils/geocode`, `GET /api/vn/tax-lookup`, `GET /api/vn/vcb-rates`
