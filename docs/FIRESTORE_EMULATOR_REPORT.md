# BÁO CÁO FIRESTORE RULES & EMULATOR — V4.3.0

- **Lint cú pháp & logic Rules (`npm run lint:rules`):** **`UNIT_TEST_VERIFIED`** — `eslint firestore.rules` đạt **`0` lỗi, `0` cảnh báo**.
- **Trạng thái triển khai Rules live:** **`LIVE_VERIFIED`** — đã triển khai lên dự án `ai-studio-applet-webapp-13c4d` (CSDL `ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5`); chu kỳ V4.3 không có thay đổi phá hủy schema.
- **Trạng thái thực thi Firestore Rules Emulator:** **`CONFIG_REQUIRED`**

## Lý do trung thực Emulator chưa chạy trong sandbox nội bộ
- Bộ kiểm thử `firestore.rules.test.ts` (bao gồm các kịch bản cô lập 2 tài khoản và chặn chiếm quyền VinaMeet host/co-host) yêu cầu **Java 21** để khởi chạy Firebase Local Emulator Suite.
- Môi trường build/sandbox hiện tại không cài sẵn Java 21.

## Cách kích hoạt kiểm thử Emulator an toàn
1. Mở GitHub Actions trên repository `https://github.com/taminhnghia/VinaOffice.git`.
2. Chọn workflow **CI** → nhấn **Run workflow (`workflow_dispatch`)** cho job **Firestore Rules Emulator** (đã cấu hình sẵn Java 21 trong `.github/workflows/ci.yml`).
3. Không chạy test ghi/xóa dữ liệu trực tiếp lên Firestore sản xuất.
