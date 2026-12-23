# VINAOFFICE AI — E2E TEST REPORT (V4.3.0)

- **File kiểm thử:** `tests/e2e/smoke.spec.ts`
- **Trạng thái thực thi trực tiếp:** `IMPLEMENTED` (chưa thực thi Playwright against live `https://www.vinaoffice.asia` trong sandbox CI nội bộ)

## Phạm vi kịch bản đã sẵn sàng

| Kịch bản | Viewport / Endpoint | Trạng thái | Ghi chú |
|---|---|---|---|
| Homepage & đồng bộ 75 tiện ích | Desktop default | `IMPLEMENTED` | Kiểm tra title & text `75`, `VinaMeet` |
| `/api/health` trả `4.3.0`, không lộ secret | API GET | `IMPLEMENTED` | Kiểm tra regex không chứa `GEMINI_API_KEY`, `SECRET_ACCESS_KEY`, `TURN_CREDENTIAL`, `WEBHOOK_SECRET` |
| `/api/storage/status` & `/api/ai/status` trung thực | API GET | `IMPLEMENTED` | Chấp nhận `firebase_storage`, `r2_s3`, `ephemeral_local`, `unconfigured` |
| Navigation anchors 7 ứng dụng lõi | Desktop default | `IMPLEMENTED` | VinaDoc, VinaSheet, VinaSlide, VinaDrive, VinaBook, VinaChat, VinaMeet |
| Mobile viewport không tràn ngang | `360×740` & `390×844` | `IMPLEMENTED` | Kiểm tra `scrollWidth <= innerWidth + 2` trên cả hai kích thước |
| Cô lập 2 tài khoản (`Account A` vs `Account B`) | Staging Env | `CONFIG_REQUIRED` | Tự động skip nếu thiếu `E2E_TEST_ACCOUNT_A_*` / `E2E_TEST_ACCOUNT_B_*` |

## Cách chạy an toàn

```bash
PLAYWRIGHT_BASE_URL=http://localhost:3000 npx playwright test tests/e2e/smoke.spec.ts
```

> **Tuyệt đối không** chạy kịch bản ghi/xóa dữ liệu lên dự án Firebase sản xuất.
