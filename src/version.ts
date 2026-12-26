export interface AppReleaseEntry {
  version: string;
  date: string;
  titleVi: string;
  titleEn: string;
  highlightsVi: string[];
  highlightsEn: string[];
}

export const APP_VERSION = '4.5.1';
export const APP_VERSION_TAG = `v${APP_VERSION}`;
export const APP_BUILD_DATE = '2026-12-25';

export const APP_RELEASE_HISTORY: AppReleaseEntry[] = [
  {
    version: '4.5.1',
    date: '25/12/2026',
    titleVi: 'V4.5.1 Final Defect Closure: Tích hợp thực Resend/payOS v2, Sổ cái nguyên tử, 8 trạng thái sẵn sàng & Khóa bảo mật biến môi trường',
    titleEn: 'V4.5.1 Final Defect Closure: Real Resend/payOS v2 Adapters, Atomic Payment Ledger, 8-State Readiness & Env Boundary Hardening',
    highlightsVi: [
      'Gỡ bỏ hoàn toàn fallback biến server đọc VITE_GEMINI_API_KEY tại 4 hàm serverless AI và bổ sung đầy đủ biến runtime trong .env.example.',
      'Chuẩn hóa mô hình 8 trạng thái sẵn sàng (NOT_CONFIGURED → LIVE_ENABLED); tách bạch TURN/LiveKit & NEXO ERP thành tùy chọn không chặn gói Office tiêu chuẩn.',
      'Nâng cấp emailAdapter.ts dùng Resend HTTPS REST API thực (Idempotency-Key, retry 429/5xx, whitelist domain, giới hạn tốc độ giờ, chặn gửi trùng Firebase) và nút Test chỉ dành cho Chủ sở hữu.',
      'Nâng cấp payosAdapter.ts + paymentStore.ts: gọi payOS v2 thực, không coi PAYMENT_LIVE_ENABLED là sandbox_ready, khóa nguyên tử rollback khi lỗi giữa chừng, chống double-extend & ghi audit trail.',
      'Gia cố firestore.rules (thêm paymentOrders, paymentEvents, subscriptionEntitlements, paymentAuditLogs chỉ server ghi), mở rộng kiểm thử đối kháng và nâng Smart PWA Cache lên v451.',
    ],
    highlightsEn: [
      'Removed VITE_GEMINI_API_KEY server fallbacks from 4 AI serverless endpoints and restored missing runtime keys in .env.example.',
      'Added explicit 8-state commercial readiness machine; TURN/LiveKit and NEXO ERP are optional and no longer block standard Office checkout.',
      'Upgraded emailAdapter.ts with real Resend HTTPS REST API transport (Idempotency-Key, retries, sender allowlist, hourly rate limit, Firebase duplicate suppression) and owner-only test endpoint.',
      'Upgraded payosAdapter.ts + paymentStore.ts with real payOS v2 calls, atomic rollback ledger preventing double-activation/double-extension, refunds, reconciliation, and audit logs.',
      'Hardened firestore.rules for server-only payment ledger collections, expanded adversarial rules tests, and bumped Smart PWA Cache to v451.',
    ],
  },
  {
    version: '4.5.0',
    date: '23/12/2026',
    titleVi: 'V4.5 Stable Release Candidate: Gia cố Bảo mật Cuối, Web Worker ExcelJS thực, Adapter payOS/Email/Giám sát & Trung tâm Quản trị 12 mục',
    titleEn: 'V4.5 Stable Release Candidate: Final Security Closure, Dedicated ExcelJS Worker, payOS/Email/Monitoring Adapters & 12-Section Admin Center',
    highlightsVi: [
      'Khép kín bảo mật phụ thuộc: ghim minimatch@^11.0.12 qua overrides; npm audit --omit=dev giảm từ 4 xuống 3 (0 Critical, 0 High, chỉ còn glob build-time trong workbox-build/vite-plugin-pwa).',
      'ExcelJS Web Worker thực (src/workers/spreadsheetWorkerRuntime.ts + spreadsheetWorker.ts): chạy tách luồng nền trên trình duyệt kèm chuyển giao ArrayBuffer, hủy AbortSignal, giới hạn thời gian và dự phòng main-thread an toàn.',
      'Chuẩn bị hạ tầng thương mại (chưa kích hoạt trả phí): thêm api/_lib/payosAdapter.ts (chữ ký ASCII HMAC-SHA256, timingSafeEqual, replay 300s, idempotency, chặn kích hoạt từ frontend), api/_lib/emailAdapter.ts (5 mẫu email tiếng Việt đã escape HTML), và src/utils/monitoringAdapter.ts (vòng đệm lỗi đã ẩn secret/email).',
      'Bổ sung .env.example sạch không chứa bí mật, đồng bộ /api/health Express & Vercel lên 4.5.0 (giữ nguyên 12/12 serverless functions) và nâng cấp Smart PWA Cache lên v45.',
      'Mở rộng Trung tâm Kích hoạt Sản xuất & Vận hành với đủ 12 mục quản trị chỉ đọc (không số liệu giả) và căn chỉnh dữ liệu seed của firestore.rules.test.ts khớp tuyệt đối lược đồ firestore.rules.',
    ],
    highlightsEn: [
      'Dependency security hardening: pinned minimatch@^11.0.12 override; production audit dropped from 4 to 3 (0 Critical, 0 High, build-time glob only inside workbox-build/vite-plugin-pwa).',
      'Dedicated module Web Worker for ExcelJS parsing with transferable ArrayBuffer, AbortSignal cancellation, timeouts, and safe main-thread fallback.',
      'Provider-independent commercial adapters (strictly locked CONFIG_REQUIRED): api/_lib/payosAdapter.ts (ASCII-sorted HMAC-SHA256 + timingSafeEqual + entitlement guard), api/_lib/emailAdapter.ts (5 HTML-escaped Vietnamese templates), and src/utils/monitoringAdapter.ts (secret/email-scrubbing ring buffer).',
      'Added secret-free .env.example, synced Express & Vercel /api/health to 4.5.0 (preserving 12/12 Vercel serverless functions), and bumped Smart PWA Cache to v45.',
      'Expanded read-only Operations & Activation Center across 12 sections (zero fabricated metrics) and aligned firestore.rules.test.ts seeds with exact firestore.rules schemas.',
    ],
  },
  {
    version: '4.4.0',
    date: '23/12/2026',
    titleVi: 'V4.4 Stable Release Candidate: Vá lỗ hổng phụ thuộc (0 High/Critical), Chuyển sang ExcelJS an toàn, Nền tảng thanh toán độc lập & Lazy-load Kho mẫu',
    titleEn: 'V4.4 Stable Release Candidate: 0 High/Critical Prod Deps, Safe ExcelJS Migration, Payment Foundation & Lazy Template Catalog',
    highlightsVi: [
      'Bảo mật phụ thuộc: nâng firebase 13.4.0 → 13.5.1, gỡ bỏ hoàn toàn xlsx@0.18.5, chuyển sang exceljs@4.4.0 kèm overrides (unzipper@^0.12.5, uuid@^11.1.1); npm audit --omit=dev giảm từ 9 (5 High) xuống 4 (0 Critical, 0 High, chỉ còn 4 Moderate build-time PWA).',
      'Xử lý bảng tính an toàn (src/utils/safeXlsxAdapter.ts + Web Worker guard): kiểm tra dung lượng & ZIP bomb, phân tích CSV/TSV chuẩn RFC-4180 tiếng Việt UTF-8, bảo toàn công thức/định dạng VND/gộp ô/ghi chú, từ chối rõ ràng tệp .xls nhị phân cũ.',
      'Hiệu năng khởi động: tách src/data/workspaceTemplateMeta.ts và lazy-load src/data/workspaceTemplates.ts để gỡ gói data-templates (464 kB) khỏi luồng tải ban đầu; đồng bộ Smart PWA Cache V4.4 (không chạm IndexedDB).',
      'Nền tảng thương mại hóa (chưa kích hoạt trả phí): thêm src/services/paymentFoundationService.ts (payOS/Stripe/chuyển khoản, giá server-authoritative, mã giảm giá, chữ ký HMAC webhook chống replay & idempotency, chặn kích hoạt gói từ callback client).',
      'Mở rộng Trung tâm Kích hoạt Sản xuất với các tab quản trị chỉ đọc trung thực (không dữ liệu giả), đồng bộ /api/health Express & Vercel lên 4.4.0 (giữ nguyên 12/12 serverless functions) và bổ sung bộ test Vitest Firestore Rules chạy trên Emulator CI.',
    ],
    highlightsEn: [
      'Dependency security: upgraded firebase 13.4.0 → 13.5.1, removed vulnerable xlsx@0.18.5, migrated to exceljs@4.4.0 with overrides (unzipper@^0.12.5, uuid@^11.1.1); production audit dropped from 9 (5 High) to 4 (0 Critical, 0 High, build-time PWA only).',
      'Hardened spreadsheet adapter & Web Worker guard: size/ZIP-bomb checks, RFC-4180 Vietnamese UTF-8 CSV/TSV parser, formula/VND/merge/note preservation, and explicit legacy binary .xls rejection.',
      'Startup performance: extracted src/data/workspaceTemplateMeta.ts and lazy-loaded workspaceTemplates.ts to remove 464 kB data-templates from startup modulepreload; bumped Smart PWA Cache to v44.',
      'Provider-independent payment foundation (locked, zero paid auto-activation): payOS/Stripe/manual transfer contracts, server-authoritative pricing, coupons, HMAC webhook replay/idempotency guard, and client-callback rejection.',
      'Expanded read-only Production Activation Center operational tabs (zero fake data), aligned both Express and Vercel /api/health to 4.4.0 (12/12 functions), and added runnable Vitest Firestore Rules suite for CI Emulator.',
    ],
  },
  {
    version: '4.3.0',
    date: '23/12/2026',
    titleVi: 'V4.3 Public Beta Candidate: Tối ưu Tải & Smart PWA Cache (-89,5% Precache), Smart Workspace, Universal Search & Gia cố Bảo mật File',
    titleEn: 'V4.3 Public Beta Candidate: Smart PWA Cache (-89.5% Precache), Smart Workspace, Universal Search & File Parsing Safety',
    highlightsVi: [
      'Hiệu năng thực đo: tách src/utils/fileHelpers.ts khỏi officeIO.ts (17 component nhẹ hết phụ thuộc Office/PDF), xóa cảnh báo INEFFECTIVE_DYNAMIC_IMPORT, gỡ vendor-pdf/vendor-office-io/vendor-charts khỏi modulepreload khởi đầu HTML (-3,23 MB eager JS), lazy-load ProductionActivationCenterModal.',
      'Smart PWA Cache V4.3: chỉ precache shell thiết yếu, tách cache động riêng có giới hạn cho trình soạn thảo/vendor; giảm precache từ 153 mục (22.978 KiB) xuống 23 mục (2.405 KiB, -89,5%) và bổ sung dọn cache an toàn không chạm IndexedDB.',
      'Smart Workspace V4.3: nâng cấp trực tiếp UnifiedAppShellNav với chế độ Cơ bản/Chuyên sâu, sắp xếp/ẩn/khôi phục widget, nút Tìm nhanh (Ctrl+K) và dọn cache PWA an toàn.',
      'Universal Search không dấu phân quyền (local vs connected), Smart Clipboard không tự gửi AI ra ngoài, lịch sử thực thi workflow + phân biệt chữ ký số CA và dấu ảnh minh họa.',
      'Gia cố bảo mật nhập tệp DOCX/XLSX/PPTX: giới hạn dung lượng tệp (25MB/15MB), kiểm tra ZIP bomb (số entry, dung lượng giải nén dự kiến & path traversal) và bộ xuất chẩn đoán ẩn trường nhạy cảm.',
    ],
    highlightsEn: [
      'Measured performance: extracted zero-dep src/utils/fileHelpers.ts (17 callers decoupled from Office/PDF), eliminated INEFFECTIVE_DYNAMIC_IMPORT, removed vendor-pdf/office-io/charts from startup HTML modulepreload (-3.23 MB eager JS), and lazy-loaded ProductionActivationCenterModal.',
      'Smart PWA Cache V4.3: precache essential shell only, bounded runtime caches for editors/vendors; reduced precache from 153 entries (22,978 KiB) to 23 entries (2,405 KiB, -89.5%) with safe cache cleanup preserving IndexedDB.',
      'Upgraded UnifiedAppShellNav with Simple/Advanced UI mode, widget reorder/hide/restore, Ctrl+K quick search trigger, and safe PWA cache cleanup button.',
      'Added permission-aware diacritic-insensitive Universal Search, consent-first Smart Clipboard cross-app actions, workflow execution lifecycle + signature honesty classifier, and privacy-safe diagnostic report redaction.',
      'Hardened DOCX/XLSX/PPTX import parsing with file size caps, ZIP entry/decompression-bomb guards, and path-traversal checks.',
    ],
  },
  {
    version: '4.2.0',
    date: '22/12/2026',
    titleVi: 'V4.2 Public Beta Candidate: Hợp nhất Điều hướng 6 Nhóm, VinaDrive Vault V3, Mở rộng Kiểm tra Kích hoạt 10 Dịch vụ & Hồ sơ Phát hành Trung thực',
    titleEn: 'V4.2 Public Beta Candidate: 6-Group Unified Shell, VinaDrive Vault V3, 10-Service Activation Center & Honest Release Readiness',
    highlightsVi: [
      'Cập nhật định danh phát hành package.json (vinaoffice-ai@4.2.0) và /api/health đồng bộ 4.2.0 trên cả Express & Vercel Serverless (giữ nguyên ngân sách 12/12 functions, react-is@^19.0.0 và esbuild@^0.28.0).',
      'Unified Application Shell 6 nhóm điều hướng (Productivity, Workspace, Connect, AI Studio, Utilities, Business) kèm ứng dụng ghim/yêu thích, công cụ dùng gần đây và checklist hướng dẫn người mới.',
      'VinaDrive Local-First Vault V3: nâng cấp schema cộng thêm tương thích ngược V2 (tags, favorite, tìm kiếm toàn văn không dấu, phát hiện tệp trùng SHA-256, nhắc sao lưu, yêu cầu Persistent Storage, khôi phục JSON có kiểm SHA-256 và xử lý xung đột skip/overwrite/keep_both).',
      'Trung tâm Kích hoạt Sản xuất mở rộng đủ 10 dịch vụ thương mại (Gemini AI, Object Storage, Redis, TURN/SFU, Email, SMS, Thanh toán, Hóa đơn điện tử, Enterprise SSO, NEXO ERP) kèm checklist kích hoạt từng dịch vụ, giữ nguyên khóa an toàn.',
      'Kiểm chứng mở rộng: bổ sung suite kiểm thử tự động V4.2 (navigation, Vault V3, connected workflow isolation, 75 utilities, 12 template categories, commercial locks) và mở rộng Playwright smoke spec.',
      'Hoàn thiện đầy đủ 20 tài liệu phát hành & kiểm chứng theo chuẩn 8 nhãn trạng thái trung thực (IMPLEMENTED, UNIT_TEST_VERIFIED, INTEGRATION_TEST_VERIFIED, E2E_VERIFIED, LIVE_VERIFIED, CONFIG_REQUIRED, BLOCKED, PLANNED).',
    ],
    highlightsEn: [
      'Fixed package.json metadata (vinaoffice-ai@4.2.0) and aligned /api/health to 4.2.0 across Express and Vercel Serverless (preserving 12/12 function budget, react-is@^19.0.0, and esbuild@^0.28.0).',
      'Unified 6-group Application Shell navigation (Productivity, Workspace, Connect, AI Studio, Utilities, Business) with pinned favorites, recent tools, and beginner onboarding checklist.',
      'VinaDrive Local-First Vault V3 with additive V2-compatible schema: tags, favorites, diacritic-insensitive search, SHA-256 duplicate detection, backup reminder, persistent storage request, and verified JSON restore with conflict strategies.',
      'Expanded read-only Production Activation Center covering all 10 commercial services with per-service checklists while keeping paid services safely locked.',
      'Added V4.2 automated platform test suites and expanded Playwright smoke spec covering mobile viewport and commercial locks.',
      'Updated/created all 20 release documentation files using the 8 honest verification statuses.',
    ],
  },
  {
    version: '4.1.0',
    date: '22/12/2026',
    titleVi: 'V4.1 Stable Pilot (Vercel First): Sửa lỗi Build Vercel/CI, Operating Modes, VinaDrive Local-First Vault, Hợp đồng AI & VinaSlide Cổ điển',
    titleEn: 'V4.1 Stable Pilot (Vercel First): Build Fixes, Operating Modes, Local-First Vault, AI Contracts & Classic VinaSlide',
    highlightsVi: [
      'Khắc phục triệt để lỗi Build CI & Vercel: bổ sung react-is@^19.0.0 (lỗi Rolldown Recharts) và nâng esbuild lên ^0.28.0 (khắc phục lỗi ERESOLVE của Vite 8 trên Vercel npm install); đồng bộ package-lock.json.',
      'Chế độ vận hành tập trung (LOCAL / CONNECTED / COMMERCIAL LOCK) trong src/config/runtimeCapabilities.ts và Trung tâm Kích hoạt Sản xuất (read-only) trong Admin CMS.',
      'VinaDrive Local-First IndexedDB V2: cô lập tuyệt đối theo tài khoản (ownerUid) & workspace, bỏ hành vi chỉ đánh chỉ mục giả >380KB, tải lên/tải về nguyên byte kèm kiểm tra SHA-256, đổi tên, di chuyển thư mục, lịch sử phiên bản, thùng rác, sao lưu JSON và banner trung thực.',
      'Hoàn thiện hợp đồng AI 35/35 routes (sửa apex/translate, apex/nl2formula, tách base64 khỏi text prompt, trả 503 CONFIG_REQUIRED trung thực khi thiếu GEMINI_API_KEY) và kiểm tra quyền sở hữu prefix trên /api/storage/sign.',
      'Bổ sung SafePwaUpdateBanner kết nối luồng cập nhật Service Worker an toàn (không tự tải lại khi tài liệu đang sửa) và di chuyển thêm 26 lời gọi AI sang authFetch.',
      'Bổ sung Menu cổ điển & màn hình làm việc theo phong cách LibreOffice Impress cho VinaSlide (kèm nút chuyển đổi Ribbon ↔ Cổ điển giống VinaSheet).',
    ],
    highlightsEn: [
      'Fixed CI & Vercel production builds: installed react-is@^19.0.0 (Rolldown/Recharts) and upgraded esbuild to ^0.28.0 (Vite 8 ERESOLVE on Vercel); synced package-lock.json.',
      'Centralized LOCAL / CONNECTED / COMMERCIAL LOCK runtime capabilities registry and read-only Admin Production Activation Center.',
      'VinaDrive Local-First IndexedDB V2 with strict ownerUid/workspace isolation, real full-byte storage (removed >380KB index-only fake path), SHA-256 integrity checks, rename/move/versioning/trash/JSON backup.',
      'Aligned AI API contracts (fixed apex/translate & apex/nl2formula, stripped base64 from text prompts, strict 503 CONFIG_REQUIRED on unconfigured media routes) and added prefix ownership checks on /api/storage/sign.',
      'Connected SafePwaUpdateBanner to prompt-based SW updates, migrated 26 additional AI callers to authFetch, and added LibreOffice Impress-style Classic Menu & Workspace toggle for VinaSlide.',
    ],
  },
  {
    version: '4.0.0',
    date: '21/12/2026',
    titleVi: 'Mega Upgrade V3.2–V4.0: Đồng bộ 35/35 AI Routes, Bảo mật Rules & CORS, Storage Ký HMAC, Không gian 5 Phạm vi & NexoERP Gateway',
    titleEn: 'Mega Upgrade V3.2–V4.0: 35/35 AI Route Parity, Hardened Rules & CORS, HMAC Signed Storage, 5-Scope Workspace & NexoERP Gateway',
    highlightsVi: [
      'CI/CD tất định: tạo package-lock.json, sửa .github/workflows/ci.yml (npm ci, typecheck, unit test, rules lint, build, optional emulator & Playwright qua workflow_dispatch).',
      'Đồng bộ 35/35 API AI lên Vercel Serverless thông qua bộ điều phối đơn Hobby-safe (api/ai/dispatch.ts + vercel.json rewrites), gỡ bỏ wildcard CORS Access-Control-Allow-Origin: *.',
      'Bảo mật & Xác thực: authApiClient tự đính kèm Firebase ID Token & refresh khi 401; bộ đếm giới hạn Upstash Redis tùy chọn; siết chặt firestore.rules cho VinaMeet (waiting room, co-host, kick) và triển khai live.',
      'VinaDrive nâng cao: token ký HMAC cho tệp riêng tư, phiên tải resumable theo mảnh có kiểm SHA-256, quản lý phiên bản/thùng rác và bộ nhớ byte IndexedDB cục bộ kèm banner trung thực.',
      'Không gian làm việc 5 phạm vi (Cá nhân / Công ty / Phòng ban / Dự án / Được chia sẻ) gắn trực tiếp lên Hub; Connected Work Objects; 8 Trợ lý Vina giám sát; Template Hub 12 nhóm; Subscription/Affiliate guard; và NexoERP HMAC Webhook Gateway.',
    ],
    highlightsEn: [
      'Deterministic CI/CD with committed package-lock.json, rules lint, build, and workflow_dispatch emulator/Playwright jobs.',
      '35/35 AI route parity on Vercel Serverless via single Hobby-safe dispatcher (api/ai/dispatch.ts), removing wildcard CORS.',
      'Centralized authApiClient with ID token injection/refresh, optional Upstash Redis rate-limit adapter, hardened & deployed Firestore Rules for VinaMeet + Enterprise workspaces.',
      'Signed HMAC private storage tokens, resumable chunk sessions with SHA-256, versioning/trash, real local IndexedDB byte storage, and honest durability banner.',
      '5-scope UnifiedWorkspaceBar integrated into Hub, Connected Work Objects, 8 supervised Vina Agents, 12-category Template Hub, Subscription/Affiliate safety rules, and NexoERP HMAC webhook gateway.',
    ],
  },
  {
    version: '3.1.0',
    date: '21/12/2026',
    titleVi: 'Nâng cấp V3.1: Storage Adapter, Bảo mật JWT/RBAC, Sửa lỗi FORM-01, AI Gateway & Không gian Làm việc Thống nhất',
    titleEn: 'V3.1 Upgrade: Storage Adapter, JWT/RBAC Hardening, FORM-01 Fix, Unified AI Gateway & Workspace Scopes',
    highlightsVi: [
      'Storage Adapter (R2/S3 SigV4 & kiểm tra sẵn sàng Firebase Storage) kèm SHA-256 checksum, hạn mức quota, báo cáo trung thực CONFIG_REQUIRED/ephemeral và lộ trình di chuyển media VinaBook có rollback.',
      'Bảo mật phía server: xác thực Firebase ID Token không cần IAM, phân quyền VinaMeet Host/Co-host/Participant/Guest chống giả mạo userId, thu hồi quyền phòng họp, CORS allowlist và audit log.',
      'Sửa lỗi FORM-01 trên VinaSheet: lan truyền chặt chẽ mã lỗi (#CYCLE!, #DIV/0!, #REF!, #VALUE!, #N/A) xuyên suốt phép tính, so sánh, hàm tổng hợp & liên sheet; bổ sung hàm thuế TNCN theo phiên bản & ngày hiệu lực.',
      'Unified AI Gateway (api/_lib/aiGateway.ts) tập trung model, timeout/retry, quota ngày, ước tính chi phí, local fallback & kiểm chứng trích dẫn VinaKnowledge theo tài liệu được phép đọc.',
      'Không gian làm việc thống nhất (Cá nhân / Công ty / Phòng ban / Dự án), đồng bộ số tiện ích 75 từ Tool Registry lên website thương mại và bổ sung GitHub Actions CI + Playwright smoke spec.',
    ],
    highlightsEn: [
      'Production storage adapter (R2/S3 SigV4 & Firebase Storage readiness) with SHA-256 checksums, server quota, honest unconfigured reporting, and rollback-capable VinaBook migration manifest.',
      'Zero-IAM Firebase ID token verification, server-derived VinaMeet Host/Co-host/Participant/Guest RBAC, revocation list, strict CORS allowlist, and audit event buffer.',
      'Fixed VinaSheet FORM-01 error propagation across arithmetic, comparisons, conditionals, aggregates, and cross-sheet refs; added effective-date versioned VN PIT tax helpers.',
      'Unified AI Gateway centralizing model registry, timeout/retry, daily quota, cost estimation, local fallback, and VinaKnowledge citation verification.',
      'Unified Workspace scope bar (Personal/Company/Department/Project), synced 75 Tool Registry count on commercial landing page, plus GitHub Actions CI & Playwright smoke spec.',
    ],
  },
  {
    version: '1.9.0',
    date: '18/12/2026',
    titleVi: 'Gói Vượt trội Toàn trang: Bảng điều khiển Hôm nay, Tập trung 0đ, VinaBoard, VinaCRM, Lương Net/Gross & Sổ Thu Chi',
    titleEn: 'All-in-One Workspace Leap: Today Cockpit, Focus Dock, VinaBoard, VinaCRM, Payroll ZIP & SME Cashflow',
    highlightsVi: [
      'Dải Tổng hợp "Hôm nay" ngay Trang chủ: Tự tổng hợp việc đến hạn (VinaTask), hạn HĐ/công nợ sắp tới, Lịch Âm–Dương, tỷ giá Vietcombank trực tiếp & nâng cấp 5 Chế độ theo Nghề nghiệp.',
      'Góc Tập trung & Dán nhanh toàn trang: Đồng hồ Pomodoro kèm âm thanh nền ngoại tuyến 0đ, Két Dán nhanh (MST, STK, mẫu trả lời) & Sổ Tay Nổi chuyển thành VinaDoc / VinaTask 1 chạm.',
      'VinaBoard (Bảng trắng Tư duy & Mindmap kéo-thả) xuất PNG HD / VinaSlide / VinaTask & VinaCRM Mini (Sổ Khách hàng 360°, Pipeline Kanban, tự tra MST sinh Báo giá/Hợp đồng).',
      'Studio Tính Lương Net ↔ Gross · Thuế TNCN · BHXH 4 vùng xuất Phiếu lương ZIP & Sổ Quỹ Thu – Chi Dòng tiền SME xuất VinaSheet chuẩn công thức.',
    ],
    highlightsEn: [
      'Today Command Cockpit on Hub with live task/deadline counts, Lunar/Solar date, VCB FX rate & 5 profession presets.',
      'Global Focus Pomodoro + offline Web Audio ambient sounds, Quick Snippets drawer & Floating Scratchpad.',
      'VinaBoard drag-and-drop whiteboard/mindmap and VinaCRM Mini with Kanban pipeline & VN Tax ID lookup.',
      'VN Payroll Net/Gross studio with batch ZIP payslips and SME Cashflow tracker with formula-ready VinaSheet export.',
    ],
  },
  {
    version: '1.8.0',
    date: '18/12/2026',
    titleVi: '6 Studio Nâng cấp Toàn diện: VinaSign ZIP, VinaVault, VinaMeet Notes, Cảnh báo Hạn, Slide Tài chính & Xưởng Ảnh 0đ',
    titleEn: '6 New Productivity Studios: Batch VinaSign ZIP, VinaVault, VinaMeet Notes, Expiry Alerts, Financial Slide & Photo Lab',
    highlightsVi: [
      'VinaSign Hàng loạt & Đóng gói ZIP: Trộn danh sách từ VinaSheet/CSV kèm con dấu đỏ, mã QR xác thực & Brand Kit rồi xuất trọn bộ ZIP sẵn sàng in PDF.',
      'VinaVault (Ctrl+Shift+F): Tra cứu toàn văn tiếng Việt không dấu xuyên suốt VinaDoc, ô bảng tính VinaSheet & VinaSlide kèm gắn nhãn lưu trữ.',
      'VinaMeet Notes: Ghi âm cuộc họp trực tiếp hoặc tải tệp audio, tự tách người nói, quyết định & đẩy thẳng đầu việc sang bảng Kanban VinaTask.',
      'Cảnh báo Hạn Hợp đồng · Bảo hành · Công nợ tự quét mốc hạn toàn không gian làm việc, Báo cáo Tài chính → VinaSlide 1 chạm & Xưởng Ảnh Văn phòng 0đ (tách nền chữ ký, căn thẳng scan, nén ảnh ZIP).',
    ],
    highlightsEn: [
      'VinaSign Batch Stamp & ZIP Packager with red company seal, verification QR codes & Brand Kit letterhead.',
      'VinaVault (Ctrl+Shift+F) diacritic-insensitive full-text search across VinaDoc, VinaSheet & VinaSlide with custom tags.',
      'VinaMeet Notes live recording/audio upload with speaker & action-item extraction pushed straight into VinaTask Kanban.',
      'Auto-scanning Contract/Warranty/Receivable Expiry Alerts, 1-Click Financial KPI to VinaSlide, and 0đ Office Photo Lab.',
    ],
  },
  {
    version: '1.7.0',
    date: '18/12/2026',
    titleVi: 'Hiệu suất 60fps (Ảo hóa + Web Worker + Delta Sync) & 4 Studio Xử lý Công việc Mới',
    titleEn: '60fps Virtualization, Web Worker, Delta Sync & 4 New Productivity Studios',
    highlightsVi: [
      'Ảo hóa danh sách & phân trang tự động: VinaSheet mượt mà tới 5.000 dòng, Bảng tin VinaBook tự nạp khi cuộn và VinaDrive hiển thị phân trang siêu nhẹ.',
      'Động cơ Web Worker & Đồng bộ chênh lệch (Delta Sync): Đẩy tách bảng/quét đầu việc sang nền và bỏ qua các lần ghi Cloud trùng lặp kèm lưu dự phòng IndexedDB khi mất mạng.',
      'VinaAutomate (Quy trình không cần code): Nhập dữ liệu 1 lần tự sinh đồng bộ Hợp đồng/Báo giá/Biên bản VinaDoc và Bảng tính VinaSheet có công thức =SUM().',
      'VinaOCR Bảng biểu, VinaTask (Kanban + Lịch biểu + Tự quét việc từ VinaDoc) & Brand Kit thương hiệu dùng chung 1 chạm cho VinaDoc và VinaSlide.',
    ],
    highlightsEn: [
      'Viewport virtualization & progressive pagination across VinaSheet (up to 5,000 rows), VinaBook Feed & VinaDrive Cloud.',
      'Background Web Worker offloading plus Delta Sync content fingerprinting and IndexedDB offline backup queue.',
      'VinaAutomate no-code workflow builder generating linked VinaDoc + VinaSheet documents in one run.',
      'VinaOCR Smart Table Extractor, VinaTask Sprint & Calendar Hub, and Shared Brand Kit for 1-click branded VinaDoc & VinaSlide.',
    ],
  },
  {
    version: '1.6.0',
    date: '18/12/2026',
    titleVi: 'Nâng cấp VinaBook & VinaChat: Ra mắt VinaSnap và VinaMood trực tiếp',
    titleEn: 'VinaBook & VinaChat Upgrade: Live VinaSnap Moments & VinaMood Status Hub',
    highlightsVi: [
      'VinaSnap: Chụp ảnh 1:1 trực tiếp bằng Camera (đổi cam trước/sau) hoặc tải ảnh, gắn thẻ chú thích 4 phong cách, nhãn cảm xúc, thả reaction bay nổi & trả lời thẳng vào VinaChat.',
      'VinaMood: Check-in tâm trạng, việc đang làm, địa điểm, nhạc đang nghe kèm hẹn giờ tự ẩn (4g/8g/24g/Ghim), chuỗi check-in (Streak), cổ vũ bạn bè & đồng bộ nhãn trạng thái trực tiếp lên danh bạ VinaChat.',
      'Thanh truy cập nhanh 1 dòng gọn gàng trên Bảng tin VinaBook cùng lối tắt VinaSnap & VinaMood ngay trên Menu trái và Trung tâm Tiện ích.',
      'Cải tiến VinaBook & VinaChat: Thanh điều hướng siêu gọn, tìm kiếm & sắp xếp bài viết (Mới nhất / Nổi bật), chip trả lời nhanh 1 chạm & lối tắt VinaSnap / VinaMood ngay khung chat.',
    ],
    highlightsEn: [
      'VinaSnap: Live 1:1 camera capture (front/rear toggle) & photo upload, 4 floating caption themes, mood/location tags, animated emoji reactions, history grid & 1-click reply directly into VinaChat.',
      'VinaMood: Mood, activity, location & music check-ins with expiry timers, daily check-in streak, activity timeline, cheers & live status badges synced into VinaChat contacts & DM headers.',
      'Compact single-row VinaSnap & VinaMood launcher bar in the VinaBook Feed plus direct shortcuts in the Sidebar Menu and Utilities Hub.',
      'VinaBook & VinaChat polish: Compact zero-clipping top bar, Feed instant search + Latest/Popular sort, 1-tap Quick-Reply chips & direct VinaSnap/VinaMood shortcuts in the chat composer.',
    ],
  },
  {
    version: '1.5.0',
    date: '17/12/2026',
    titleVi: 'Khởi động Siêu tốc, Tải dữ liệu tức thì (SWR) & Nâng cấp Trung tâm Tiện ích',
    titleEn: 'Turbo Fast Startup, Instant SWR Data Hydration & Upgraded Utilities Hub',
    highlightsVi: [
      'Tách gói tải lười (Code-Splitting & Lazy Load) cho 45+ hộp thoại, thư viện đọc/ghi Office & PDF giúp giảm mạnh dung lượng tải ban đầu và khởi động gần như tức thì.',
      'Tối ưu phông chữ không chặn hiển thị, bật nén Gzip + bộ nhớ đệm bất biến (Immutable Cache) cho tài nguyên tĩnh và rút gọn màn hình khởi động.',
      'Tải nhanh dữ liệu theo cơ chế SWR (Stale-While-Revalidate): hiện ngay hồ sơ, hạn gói, dung lượng VinaDrive & tài liệu gần đây ở khung hình đầu tiên trong khi đồng bộ ngầm với Cloud.',
      'Nâng cấp Trung tâm Tiện ích: tìm kiếm tiếng Việt không dấu siêu nhanh (phím /), thanh Dùng gần đây (Recently Used), lọc 0đ/AI và nạp trước thông minh khi di chuột.',
    ],
    highlightsEn: [
      'Deep code-splitting & lazy loading across 45+ modals, secondary views, and Office/PDF parsers for dramatically faster cold & warm startup.',
      'Non-blocking secondary fonts, Firebase preconnect hints, Gzip compression, immutable asset caching, and instant repeat-session startup.',
      'Stale-While-Revalidate (SWR) local hydration displays profile, plan quota, CMS banners & recent docs instantly while Firestore syncs silently.',
      'Upgraded Utilities Hub with diacritic-insensitive instant search (/ shortcut), Recently Used bar, 0đ/AI filter chips & hover prefetching.',
    ],
  },
  {
    version: '1.4.0',
    date: '17/12/2026',
    titleVi: 'Nâng cấp toàn diện 4 bộ Office & Kho mẫu Giáo án – Đề án – Tham luận',
    titleEn: 'Major 4-App Office Upgrade & Vivid Academic/Proposal Templates',
    highlightsVi: [
      'VinaDoc: Lệnh gõ nhanh / nâng cao (/callout, /checklist, /ky2ben, /baogia, /swot, /nd30) & Chấm điểm chuẩn hóa 1 chạm Nghị định 30/2020/NĐ-CP.',
      'VinaSheet: Chế độ Bảng Kanban kéo-thả đồng bộ 2 chiều với bảng tính & Biểu mẫu nhập liệu (Sheet-to-Form).',
      'VinaSlide: Studio Sơ đồ Doanh nghiệp SVG (Phễu, OrgChart, SWOT, Lộ trình, Lưu đồ) & Màn hình Diễn giả 2 màn hình kèm đồng hồ đếm ngược.',
      'VinaPDF: Đóng dấu Giáp lai chia mép tự động, Watermark cá nhân hóa hàng loạt xuất ZIP & So sánh điểm ảnh trực quan.',
      'Kho mẫu mới: 6 mẫu Giáo án CV 5512, Kế hoạch Dự án, Đề án Chuyển đổi số, Bài Tham luận Hội nghị & Slide tương tác 5E + Executive.',
    ],
    highlightsEn: [
      'VinaDoc: Enhanced / slash blocks & 1-click Decree 30/2020/ND-CP Compliance Grader.',
      'VinaSheet: Drag-and-drop Kanban board & auto-generated Sheet-to-Form data entry.',
      'VinaSlide: Editable SVG Business Diagrams & Dual-Screen Presenter Console with countdown timer.',
      'VinaPDF: Split-edge red seal, personalized batch watermark ZIP exporter & pixel visual diff.',
      'Templates: 6 rich Vietnamese templates for Lesson Plans, Project Plans, Proposals & Conferences.',
    ],
  },
  {
    version: '1.3.0',
    date: '16/12/2026',
    titleVi: 'Đăng nhập Google an toàn trên Windows/macOS & Tự động nâng cấp qua GitHub',
    titleEn: 'RFC 8252 System-Browser Google Auth & Auto-Update Desktop Installers',
    highlightsVi: [
      'Chuyển luồng đăng nhập Google trên ứng dụng Windows/macOS sang trình duyệt hệ thống chuẩn RFC 8252, khắc phục triệt để chặn bảo mật.',
      'Tự động biên dịch & phát hành bộ cài .exe / .dmg qua GitHub Actions kèm tự động cập nhật phần mềm.',
    ],
    highlightsEn: [
      'System-browser loopback Google OAuth handoff for Windows/macOS desktop apps.',
      'Automated GitHub Actions desktop installer releases & seamless auto-updates.',
    ],
  },
  {
    version: '1.2.0',
    date: '15/12/2026',
    titleVi: 'Menu trái ẩn/hiện kiểu thanh icon & Bộ công cụ VinaSlide/VinaSheet Ultimate',
    titleEn: 'Collapsible Icon-Rail Sidebar & VinaSlide/VinaSheet Ultimate Studios',
    highlightsVi: [
      'Bổ sung nút thu gọn / mở rộng menu bên trái sang thanh icon gọn gàng kèm phím chuyển nhanh.',
      'VinaSlide Morph mượt mà, ghi hình bài thuyết trình .webm & VinaSheet Dashboard, Gantt, Đối soát 2 bảng.',
    ],
    highlightsEn: [
      'Collapsible desktop sidebar with compact icon rail and instant expand controls.',
      'VinaSlide Morph + live .webm recording and VinaSheet Dashboard, Gantt & 2-Way Reconcile.',
    ],
  },
];
