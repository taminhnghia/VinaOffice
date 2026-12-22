# AI API CONTRACTS — VINAOFFICE AI V4.1

All **35 AI routes** (7 dedicated files + 28 dispatched via `api/ai/dispatch.ts`) preserve their exact `/api/ai/*` URLs on both Express and Vercel Serverless.

## 1. Key Schema & Multimodal Hygiene Rules
- **No base64 truncation into text prompts:** `extractBase64MediaPart()` extracts `{ kind, base64Data, mimeType }` for multimodal calls; `stripBase64FromPayload()` replaces binary fields (>64 chars) with `[binary:<len>chars_attached_multimodally]` before logging or text prompt construction.
- **No fabricated AI success:** Without `GEMINI_API_KEY`, strict media/translation routes return HTTP **`503`** with `{ ok: false, processedByAi: false, fallback: false, code: "CONFIG_REQUIRED", manualAlternativeVi: "..." }`.
- **Authenticated callers:** 26 additional frontend `fetch('/api/ai/...')` calls migrated to `authFetch` (auto-attaches Firebase ID token & retries once on `401`).

## 2. Dispatched Route Contracts (28 Routes)

| Route | Method | Required Any Field | Unconfigured (`GEMINI_API_KEY` unset) | Status |
| --- | --- | --- | --- | --- |
| `/api/ai/word` | POST | `prompt \| instruction \| text \| content` | `200 local_fallback` draft outline | `VERIFIED_WORKING` |
| `/api/ai/word-copilot` | POST | optional | `200 local_fallback` | `VERIFIED_WORKING` |
| `/api/ai/word-proofing` | POST | `text \| content` | `200 local_fallback` spacing/punctuation check | `VERIFIED_WORKING` |
| `/api/ai/word-redline` | POST | optional | `200 local_fallback` guidance | `VERIFIED_WORKING` |
| `/api/ai/word-to-slides` | POST | optional | `200 local_fallback` slide split | `VERIFIED_WORKING` |
| `/api/ai/excel` | POST | optional | `200 local_fallback` | `VERIFIED_WORKING` |
| `/api/ai/excel-copilot` | POST | optional | `200 local_fallback` formula hints | `VERIFIED_WORKING` |
| `/api/ai/excel-ocr` | POST | multimodal | **`503 CONFIG_REQUIRED`** (`processedByAi: false`) | `VERIFIED_WORKING` |
| `/api/ai/excel-to-doc` | POST | optional | `200 local_fallback` report frame | `VERIFIED_WORKING` |
| `/api/ai/slides` | POST | optional | `200 local_fallback` outline | `VERIFIED_WORKING` |
| `/api/ai/doc-to-slides` | POST | optional | `200 local_fallback` split | `VERIFIED_WORKING` |
| `/api/ai/meeting-minutes` | POST | text or `audioBase64` | **`503`** if audio sent; `200 local_fallback` if text only | `VERIFIED_WORKING` |
| `/api/ai/meeting-diarize` | POST | multimodal | **`503 CONFIG_REQUIRED`** | `VERIFIED_WORKING` |
| `/api/ai/ocr-extract` | POST | multimodal | **`503 CONFIG_REQUIRED`** | `VERIFIED_WORKING` |
| `/api/ai/batch-invoice-ocr` | POST | multimodal | **`503 CONFIG_REQUIRED`** | `VERIFIED_WORKING` |
| `/api/ai/vat-invoice-scan` | POST | multimodal | **`503 CONFIG_REQUIRED`** | `VERIFIED_WORKING` |
| `/api/ai/id-extract` | POST | multimodal | **`503 CONFIG_REQUIRED`** | `VERIFIED_WORKING` |
| `/api/ai/legal-contract-audit` | POST | optional | `200 local_fallback` keyword check + disclaimer | `VERIFIED_WORKING` |
| `/api/ai/email-draft` | POST | optional | `200 local_fallback` template | `VERIFIED_WORKING` |
| `/api/ai/study-assistant` | POST | optional | `200 local_fallback` outline | `VERIFIED_WORKING` |
| `/api/ai/voice-to-form` | POST | multimodal | `200 local_fallback` field split | `VERIFIED_WORKING` |
| `/api/ai/chat-to-action` | POST | optional | `200 local_fallback` action-keyword extraction | `VERIFIED_WORKING` |
| `/api/ai/weekly-to-monthly` | POST | optional | `200 local_fallback` merged sections | `VERIFIED_WORKING` |
| `/api/ai/support` | POST | optional | `200 local_fallback` help guide | `VERIFIED_WORKING` |
| `/api/ai/apex/translate` | POST | `text \| payload \| content \| entries` | **`503 CONFIG_REQUIRED`** (`processedByAi: false`) | `VERIFIED_WORKING` |
| `/api/ai/apex/doc-qa` | POST | optional | `200 local_fallback` keyword snippet | `VERIFIED_WORKING` |
| `/api/ai/apex/nl2formula` | POST | `query \| prompt \| question \| text` | `200 local_fallback` pattern match | `VERIFIED_WORKING` |
| `/api/ai/apex/slide-apex` | POST | optional | `200 local_fallback` layout hint | `VERIFIED_WORKING` |

## 3. Dedicated Serverless Files (7 Routes)
- `/api/ai/bilingual-contract`, `/api/ai/knowledge`, `/api/ai/phone-scan`, `/api/ai/status`, `/api/ai/transcribe`, `/api/ai/tts`, `/api/ai/tts-stream`.
