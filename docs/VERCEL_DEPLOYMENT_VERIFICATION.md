# Vercel Deployment Verification (V4.6.0)

- **Serverless Function Budget:** **12/12 preserved** (0 new files outside `api/_lib/`).
- **Rewrites (`vercel.json`):** includes `/api/health`, `/api/email/test`, `/api/payments/{checkout,orders,orders/cancel,webhook/payos,reconcile}`, `/api/admin/diagnostics`, `/api/master-data`, `/api/billing/plans`, `/api/ecosystem/partners`, and `/api/demo/bootstrap`.
- **Live Verification Status:** **PENDING** — after pushing to GitHub/Vercel, verify `https://www.vinaoffice.asia/api/health` returns `version: "4.6.0"`, matching `commitSha`, `allowsProductionCheckout: false` (until owner unlocks), and zero leaked secrets.
