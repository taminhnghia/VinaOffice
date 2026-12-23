# MA TRẬN TƯƠNG THÍCH OFFICE & GIỚI HẠN KỸ THUẬT — V4.3.0

Tài liệu mô tả trung thực năng lực hiện có và giới hạn khi xử lý tệp Office phía client.

| Phân hệ | Định dạng hỗ trợ | Giới hạn bảo vệ V4.3 | Khả năng đã xác minh | Hạn chế trung thực |
|---|---|---|---|---|
| **VinaDoc** | `.docx` nhập/xuất, in/PDF (`wordToPdfEngine`), HTML sạch | Tối đa `25 MB`, ZIP `1,500` entries / `80 MB` giải nén | Roundtrip `.docx` cơ bản (`docx`, `mammoth`), sanitize HTML, phân trang PDF | Macro VBA, SmartArt phức tạp, và Track Changes đa lớp không bảo toàn 100% như MS Word desktop |
| **VinaSheet** | `.xlsx`, `.csv`, `.tsv` nhập/xuất | Tối đa **`15 MB`** bảng tính, ZIP safety guard | `formulaEngine` truyền lỗi nghiêm ngặt (`#DIV/0!`, `#CYCLE!`, `#REF!`, `#VALUE!`, `#N/A`), thuế TNCN theo ngày hiệu lực | Chưa hỗ trợ PivotTable/PowerQuery gốc của Excel; gói `xlsx@0.18.5` có advisory `high` chưa có bản vá npm (giảm thiểu phía client + cap 15 MB) |
| **VinaSlide** | `.pptx` nhập/xuất, Ribbon ↔ Cổ điển kiểu Impress | Tối đa `25 MB`, ZIP safety guard | Chỉnh sửa slide, layout wireframe, sidebar thuộc tính, chế độ Cổ điển (`VinaSlideClassicToolbar`/`Sidebar`) | Hiệu ứng chuyển cảnh 3D / Morph phức tạp và font nhúng bản quyền của PowerPoint bị rút gọn khi nhập |
| **VinaPDF** | Xem, chú thích cơ bản, ghép/tách, chuyển Word→PDF | Phân tích trong bộ nhớ trình duyệt | Chữ ký hiển thị được gắn nhãn trung thực `visual_stamp_only` khi không có chứng thư X.509 | **Chưa tích hợp HSM/CA ký số mật mã hợp pháp tại VN** (sẽ gắn `cryptographic_digital_signature` khi kiểm chứng X.509 thực tế) |

## Phân biệt Chữ ký số (`classifySignatureKind`)
- `visual_stamp_only`: Ảnh chữ ký / con dấu chèn trực quan — không mang giá trị xác thực mật mã.
- `cryptographic_digital_signature`: Chỉ trả về khi có chứng thư X.509 hợp lệ và đã xác minh mật mã (`hasX509Certificate: true && verifiedCryptographically: true`).
