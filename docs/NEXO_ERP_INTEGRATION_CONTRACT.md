# HỢP ĐỒNG TÍCH HỢP NEXO ERP ↔ VINAOFFICE AI (DRAFT)

Trạng thái: **`BLOCKED`** (chờ đặc tả API chính thức, sandbox endpoint và khóa ký HMAC từ `https://nexoerp.asia`)  
Phiên bản tài liệu: `v0.1-draft` (`2026-12-21`)

## 1. Mục tiêu tích hợp

Kết nối một chiều/hai chiều có kiểm soát giữa **VinaOffice AI** (`https://vinaoffice.asia`) và **NexoERP** (`https://nexoerp.asia`) qua adapter độc lập, bảo đảm không phụ thuộc cứng làm gián đoạn website hiện hữu.

## 2. Yêu cầu bảo mật tối thiểu trước khi kích hoạt

- Xác thực server-to-server bằng **HMAC-SHA256** (`X-Nexo-Timestamp`, `X-Nexo-Signature`, chống replay trong cửa sổ 300 giây).
- Tất cả credentials giữ hoàn toàn phía server (`NEXO_ERP_BASE_URL`, `NEXO_ERP_API_KEY`, `NEXO_ERP_WEBHOOK_SECRET`), tuyệt đối không gắn tiền tố `VITE_`.
- Kiểm tra quyền người dùng (`workspaceId`, `orgId`, `role`) trước khi đọc/ghi hoặc gửi dữ liệu sang AI.
- Ghi log audit mọi sự kiện đồng bộ nhưng không ghi nội dung nhạy cảm/secrets.

## 3. Hợp đồng API dự kiến (cần phía NexoERP xác nhận)

| Hướng | Endpoint đề xuất | Dữ liệu trao đổi | Trạng thái |
| --- | --- | --- | --- |
| VinaOffice → NexoERP | `POST /v1/approvals/sync` | Hồ sơ trình duyệt VinaFlow (id, title, amount, status, sha256) | `BLOCKED` |
| VinaOffice → NexoERP | `GET /v1/directory/departments` | Danh mục phòng ban & vai trò để ánh xạ Workspace | `BLOCKED` |
| NexoERP → VinaOffice | `POST /api/integrations/nexo/webhook` | Sự kiện trạng thái duyệt / cập nhật nhân sự (ký HMAC) | `BLOCKED` |

## 4. Điều kiện mở khóa (`Unblock Checklist`)

1. Tài liệu OpenAPI / JSON Schema chính thức từ NexoERP.
2. Môi trường sandbox tách biệt khỏi production.
3. Quy tắc ánh xạ `orgId` / `departmentId` / `userId` giữa hai hệ thống.
4. Danh sách sự kiện webhook và chính sách retry / idempotency key.
