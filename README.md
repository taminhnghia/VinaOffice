# VinaOffice AI (`v4.3.0` Public Beta Candidate)

Nền tảng Không gian Làm việc Số & Năng suất AI dành cho cá nhân, sinh viên, freelancer, SME và doanh nghiệp Việt Nam.

- **Website:** https://www.vinaoffice.asia/
- **Repository:** https://github.com/taminhnghia/VinaOffice.git
- **Chiến lược triển khai:** `VERCEL FIRST – COMMERCIAL LATER` (vận hành ngay trên Vercel Hobby + Firebase hiện hữu, **không tự động kích hoạt dịch vụ trả phí mới**).

## 6 Nhóm Sản phẩm Hợp nhất (Unified Application Shell — V4.3 Smart Workspace)

1. **VinaOffice Productivity:** VinaDoc, VinaSheet, VinaSlide (Ribbon ↔ Cổ điển kiểu Impress), VinaPDF, Kho mẫu 12 nhóm.
2. **VinaOffice Workspace:** VinaDrive Vault V3 (Local-First IndexedDB + SHA-256), VinaVault, VinaTask, VinaBoard, VinaFlow, Universal Search (`Ctrl+K`), Smart Clipboard.
3. **VinaOffice Connect:** VinaBook, VinaChat, VinaCall, VinaMeet, VinaSnap, VinaMood.
4. **VinaOffice AI Studio:** 8 Trợ lý AI giám sát, VinaKnowledge (trích dẫn tài liệu được phép đọc), OCR/Dịch/Bóc băng họp (khi cấu hình `GEMINI_API_KEY`).
5. **VinaOffice Utilities:** 75 tiện ích đăng ký chuẩn (PDF, chuyển mã Nét Việt, làm sạch dữ liệu, OCR cục bộ...).
6. **VinaOffice Business:** VinaCRM Mini, Sổ Quỹ SME, Bảng Lương Net/Gross, Báo cáo thuế & cổng tích hợp NexoERP (contract-ready).

## Cài đặt & Kiểm tra (Canonical: `npm`)

> Lưu ý: Repository sử dụng **`package-lock.json` (npm)** làm lockfile chuẩn cho CI và Vercel. Tệp `bun.lock` nếu có trong môi trường dev cục bộ không phải lockfile triển khai chính thức.

```bash
npm ci
npm run typecheck
npm test
npm run lint:rules
npm run build
```

## Chế độ Vận hành Trung thực

- **LOCAL MODE:** VinaDoc, VinaSheet, VinaSlide, VinaPDF, Nét Việt, 75 tiện ích, Template Hub 12 nhóm, VinaDrive IndexedDB Vault V3.
- **CONNECTED MODE:** Firebase Authentication, Firestore metadata sync, VinaBook/VinaChat, VinaMeet Firestore STUN mesh, AI Gateway (khi có `GEMINI_API_KEY`).
- **COMMERCIAL LOCK (`CONFIG_REQUIRED` / `BLOCKED` / `PLANNED`):** Object Storage (R2/S3/Firebase Storage), Upstash Redis, TURN/SFU, Email, SMS, Thanh toán, Hóa đơn điện tử, Enterprise SSO, NexoERP live.

Xem thêm chi tiết tại:
- [`docs/V43_RELEASE_REPORT.md`](./docs/V43_RELEASE_REPORT.md)
- [`docs/PERFORMANCE_COMPARISON_V42_V43.md`](./docs/PERFORMANCE_COMPARISON_V42_V43.md)
- [`docs/DEPENDENCY_SECURITY_REPORT.md`](./docs/DEPENDENCY_SECURITY_REPORT.md)
- [`docs/SMART_WORKSPACE_ARCHITECTURE.md`](./docs/SMART_WORKSPACE_ARCHITECTURE.md)
- [`docs/OFFICE_COMPATIBILITY_MATRIX.md`](./docs/OFFICE_COMPATIBILITY_MATRIX.md)
- [`docs/VAULT_MIGRATION_TEST_REPORT.md`](./docs/VAULT_MIGRATION_TEST_REPORT.md)
- [`docs/FIRESTORE_EMULATOR_REPORT.md`](./docs/FIRESTORE_EMULATOR_REPORT.md)
- [`docs/PUBLIC_BETA_READINESS.md`](./docs/PUBLIC_BETA_READINESS.md)
- [`docs/VERCEL_DEPLOYMENT_VERIFICATION.md`](./docs/VERCEL_DEPLOYMENT_VERIFICATION.md)
- [`docs/ROLLBACK_GUIDE.md`](./docs/ROLLBACK_GUIDE.md)
