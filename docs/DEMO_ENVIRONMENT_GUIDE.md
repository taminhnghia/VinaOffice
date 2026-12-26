# Isolated Demo Environment Guide (V4.6.0)

- **Module:** `src/demo/demoEnvironment.ts`
- **API Endpoint:** `GET /api/demo/bootstrap` (strictly returns HTTP `403` when `DEMO_MODE` / `VITE_DEMO_MODE` is not `true`!)
- **Synthetic Data Scope:** individual owner + company member, org + 4 departments, 4 Office docs, 3 tasks, 2 contacts, 1 meeting, 1 social post, 2 chat messages, 1 notification, 1 sample order, 1 sample audit event.
- **Isolation Guarantees:**
  - Every record carries `isDemoData: true` and `demo_` ID prefixes.
  - AI demo responses use `buildDemoAiSample()` with `isDemoSample: true, processedByAi: false`.
  - Demo payments use `MemoryPaymentRepository` and NEVER contact real payOS.
  - Demo emails NEVER contact real recipients.
  - Production starts with zero demo records.
