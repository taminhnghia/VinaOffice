# API Route Matrix — VinaOffice AI (V4.0)

Total Vercel Serverless Functions: **12 / 12** (Hobby-plan compatible: 7 dedicated AI files + 2 utils + 2 VN lookups + 1 unified `api/ai/dispatch.ts` handling 28 AI routes + 6 platform routes).

## Summary
- **Express (`server.ts`) `/api/*` routes**: 45
- **Vercel Serverless `/api/ai/*` parity**: **35 / 35** (0 pending migration)
- **CORS Policy**: Wildcard `*` removed from `vercel.json`; strict allowlist via `api/_lib/auth.ts` (`https://vinaoffice.asia`, `https://www.vinaoffice.asia`, `localhost`, `*.run.app`, `ALLOWED_ORIGINS`).

## Dispatched AI Routes (`api/ai/dispatch.ts` + `vercel.json` rewrites)
| Endpoint | Method | Auth Policy | Tier | Rate Limit / min | Local Fallback |
| --- | --- | --- | --- | --- | --- |
| `/api/ai/word` | POST | optional_auth | reasoning | 30 | Draft outline |
| `/api/ai/word-copilot` | POST | optional_auth | fast | 40 | Suggestion stub |
| `/api/ai/word-proofing` | POST | optional_auth | fast | 35 | Double-space & punctuation rules |
| `/api/ai/word-redline` | POST | optional_auth | reasoning | 20 | Local diff note |
| `/api/ai/word-to-slides` | POST | optional_auth | reasoning | 20 | Structured slide stub |
| `/api/ai/excel` | POST | optional_auth | fast | 30 | Sheet template hint |
| `/api/ai/excel-copilot` | POST | optional_auth | fast | 40 | Formula guidance |
| `/api/ai/excel-ocr` | POST | optional_auth | fast | 20 | Tesseract hint |
| `/api/ai/excel-to-doc` | POST | optional_auth | reasoning | 20 | Report skeleton |
| `/api/ai/slides` | POST | optional_auth | reasoning | 25 | 3-slide scaffold |
| `/api/ai/doc-to-slides` | POST | optional_auth | reasoning | 20 | 3-slide scaffold |
| `/api/ai/meeting-minutes` | POST | optional_auth | reasoning | 25 | Action-keyword extraction |
| `/api/ai/meeting-diarize` | POST | optional_auth | audio | 15 | Honest fallback |
| `/api/ai/ocr-extract` | POST | optional_auth | fast | 25 | Tesseract hint |
| `/api/ai/batch-invoice-ocr` | POST | optional_auth | fast | 15 | Safe fallback |
| `/api/ai/vat-invoice-scan` | POST | optional_auth | fast | 20 | Manual verification note |
| `/api/ai/id-extract` | POST | optional_auth | fast | 20 | Zero server image storage |
| `/api/ai/legal-contract-audit` | POST | optional_auth | reasoning | 15 | Mandatory clause keyword audit |
| `/api/ai/email-draft` | POST | optional_auth | fast | 35 | Email scaffold |
| `/api/ai/study-assistant` | POST | optional_auth | reasoning | 30 | Study outline |
| `/api/ai/voice-to-form` | POST | optional_auth | fast | 25 | Pair extraction hint |
| `/api/ai/chat-to-action` | POST | optional_auth | fast | 35 | Action-keyword extraction |
| `/api/ai/weekly-to-monthly` | POST | optional_auth | reasoning | 20 | 3-section monthly summary |
| `/api/ai/support` | POST | optional_auth | fast | 40 | Quick feature guide |
| `/api/ai/apex/translate` | POST | optional_auth | fast | 35 | Honest unconfigured note |
| `/api/ai/apex/doc-qa` | POST | optional_auth | reasoning | 25 | Local excerpt hint |
| `/api/ai/apex/nl2formula` | POST | optional_auth | fast | 40 | VN keyword formula mapper |
| `/api/ai/apex/slide-apex` | POST | optional_auth | reasoning | 20 | Slide scaffold |

## Dedicated Serverless AI Files (7)
`/api/ai/bilingual-contract`, `/api/ai/knowledge`, `/api/ai/phone-scan`, `/api/ai/status`, `/api/ai/transcribe`, `/api/ai/tts`, `/api/ai/tts-stream`.

## Platform & Non-AI Serverless Endpoints
- `GET /api/health` — runtime, AI, storage, rate-limit backend, NexoERP status
- `GET /api/storage/status` — honest storage durability & missing env vars
- `POST /api/storage/sign` — authenticated HMAC signed private access token
- `GET /api/meet/ice-config` — STUN + optional TURN credentials & mesh limit
- `POST /api/social/upload-media` — durable adapter upload or honest `503 CONFIG_REQUIRED`
- `POST /api/webhooks/nexo-erp` — HMAC-SHA256 + 300s replay check + idempotent queue
- `GET /api/utils/weather`, `GET /api/utils/geocode`, `GET /api/vn/tax-lookup`, `GET /api/vn/vcb-rates`
