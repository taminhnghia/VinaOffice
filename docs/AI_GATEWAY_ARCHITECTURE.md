# AI Gateway Architecture — VinaOffice AI (V4.0)

## Core Components
- **`api/_lib/aiGateway.ts`**: Centralized model registry (`gemini-helium`, `gemini-4-hydrogen`, `gemini-4-neon-tts`, `gemini-4-neon-image`), timeout/retry control, daily quota enforcement, cost estimation ledger, citation verifier (`verifyCitationsAgainstCorpus`), and local fallback generator.
- **`api/_lib/aiRouteHandlers.ts`**: Unified handler mapping all **35 `/api/ai/*` routes** with explicit auth policy, payload validation, distributed rate limiting (Upstash Redis optional + memory fallback), and honest deterministic local fallbacks (`mode: 'local_fallback'`).
- **`api/ai/dispatch.ts`**: Single Hobby-safe Vercel Serverless entry point serving 28 AI routes + 6 platform routes via explicit `vercel.json` rewrites.
- **`src/services/vinaIntelligenceService.ts`**:
  - **8 Supervised Vina Agents**: `admin`, `sales`, `hr`, `finance`, `project`, `student`, `meeting`, `document` (every write action requires explicit user confirmation).
  - **Copilot Proposal Contract**: `createCopilotProposal` → preview → `confirmAndApplyProposal` → `undoAppliedProposal`, distinguishing `sourced_from_authorized_docs` vs `ai_suggestion_review_required`.
  - **Permission-Scoped VinaKnowledge**: Diacritic-insensitive Vietnamese search strictly filtered by `ownerId`, `allowedUids`, and `orgId` before returning hits.

## Zero Hallucination / Fallback Policy
When `GEMINI_API_KEY` is absent, endpoints never claim live AI output; they explicitly return `fallback: true`, `mode: 'local_fallback'`, and `model: 'local-heuristic'`.
