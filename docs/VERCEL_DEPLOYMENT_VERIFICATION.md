# Vercel Deployment Verification (V4.5.1)

- **Serverless Function Budget:** **12/12 preserved** (`api/ai/{bilingual-contract,dispatch,knowledge,phone-scan,status,transcribe,tts-stream,tts}.ts`, `api/utils/{geocode,weather}.ts`, `api/vn/{tax-lookup,vcb-rates}.ts`).
- **Rewrites Updated in `vercel.json`:** Added 7 routes mapped to `/api/ai/dispatch?route=...` (`email/test`, `payments/checkout`, `payments/orders`, `payments/orders/cancel`, `payments/webhook/payos`, `payments/reconcile`, `admin/diagnostics`).
- **Live Production Verification Status:** **PENDING** — must verify `https://www.vinaoffice.asia/api/health` after pushing commit to GitHub/Vercel:
  - Confirm `version === "4.5.1"`.
  - Confirm `commitSha` matches GitHub `HEAD`.
  - Confirm `operatingModes.commercialReady` accurately reflects configured services (no fake `true`).
  - Confirm `turn.requiredForOfficeCommercial === false` and zero secret exposure.
