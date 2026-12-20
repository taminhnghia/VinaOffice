# VINAOFFICE AI — BÁO CÁO ĐÁNH GIÁ KỸ THUẬT (PHASE 0)

> Phiên bản kiểm toán: `V3.0-Phase0-Baseline`
> Phạm vi: Kiến trúc frontend, backend Express/WebSocket, Firestore Rules, bảo mật, hiệu năng và khả năng kiểm thử.

## 1. Kiến trúc hiện tại

- **Frontend:** React 19.0.1 + TypeScript 7.0.2 + Vite 8.3.0 + Tailwind CSS v4.3.3 + `vite-plugin-pwa`.
- **Backend:** Express 4.21.2 (`server.ts`, 44 routes gồm 34 endpoint `/api/ai/*`) + `ws` 8.23.1 (`/ws/collab` cho cộng tác thời gian thực & VinaMeet).
- **Database & Auth:** Firebase 13.4.0 (`ai-studio-c73b21d8-9a66-475c-af4f-5b3f774d00b5`), `firestore.rules` gồm 1.577 dòng với 21 collection gốc + 6 subcollection + 1 sentinel kết nối.
- **Xử lý cục bộ (0đ):** `pdf-lib`, `pdfjs-dist`, `mammoth`, `docx`, `xlsx`, `jszip`, `tesseract.js`, `jsqr`, `qrcode`, `jspdf`, `html2canvas-pro`.
- **AI Gateway:** `@google/genai ^3.8.0` gọi hoàn toàn ở server-side qua các tuyến `/api/ai/*`.

## 2. Điểm mạnh đã kiểm chứng trong mã nguồn

1. **Bảo mật Firestore chặt chẽ:** Default-deny net ở đầu tệp, ràng buộc schema nghiêm ngặt (`hasAll` / `hasOnly`), chống leo thang đặc quyền trên `/users/{userId}`, kiểm tra `hasAdminPerm(...)` chi tiết từng module, cô lập dữ liệu cá nhân theo `ownerId`.
2. **Bảo vệ API Key:** Không có API key AI bị lộ trong frontend; mọi cuộc gọi AI đi qua backend `/api/ai/*`.
3. **Danh mục công cụ đồng nhất:** Toàn bộ 75 tiện ích trong `ALL_UTILITIES` có ID duy nhất (0 trùng lặp), hỗ trợ deep link (`?section=utilities&tool=...`) và cờ bật/tắt `disabledTools` từ Admin CMS.
4. **Kiến trúc hybrid 0đ + AI:** Đa số tiện ích văn phòng/PDF/bảng tính/tiếng Việt chạy trực tiếp trên trình duyệt (nhanh, bảo mật dữ liệu, không tốn phí API).

## 3. Lỗ hổng & rủi ro kỹ thuật phát hiện

| Mã | Mức độ | Vấn đề | Tệp liên quan | Khắc phục |
| --- | --- | --- | --- | --- |
| SEC-01 | Trung bình | Thiếu header `X-Content-Type-Options: nosniff` và `Referrer-Policy` trên response Express | `server.ts:136` | Thêm ở Phase 1 (tuyệt đối không đặt `X-Frame-Options` để không hỏng iframe preview) |
| SEC-02 | Trung bình | `WebSocketServer` chưa giới hạn `maxPayload` | `server.ts:146` | Đặt `maxPayload: 2 * 1024 * 1024` (2 MB) ở Phase 1 |
| SEC-03 | Trung bình | Rate limiter chung 90 req/phút cho mọi POST `/api/*`, chưa có ngưỡng riêng chặt hơn cho `/api/ai/*` và `/api/social/upload-media` | `server.ts:1012` | Bổ sung bucket riêng: AI 45 req/phút, upload media 20 req/phút |
| SEC-04 | Thấp | `/api/social/media/:filename` đã có regex allowlist nhưng nên thêm kiểm tra biên `path.resolve` + `path.sep` và chặn `end < start` trên Range header | `server.ts:1075` | Gia cố phòng thủ nhiều lớp ở Phase 1 |
| REL-01 | Cao | Media video/audio VinaBook đang lưu tại `os.tmpdir()` — có nguy cơ mất khi máy chủ khởi động lại | `server.ts:982` | Ghi nhận backlog P0: chuyển sang Object/Cloud Storage bền vững |
| REL-02 | Trung bình | `/api/health` mới trả `{ ok, timestamp }`, thiếu uptime và trạng thái sẵn sàng AI/WS | `server.ts:1120` | Mở rộng metadata an toàn (không lộ secrets) ở Phase 1 |
| ARCH-01 | Trung bình | 15 tệp TypeScript/TSX >= 2.000 dòng (lớn nhất `WordEditor.tsx` 13.620 dòng) | `src/components/*`, `server.ts` | Tách module theo từng đợt có test hồi quy |
| QA-01 | Cao | Trước phiên nâng cấp chưa có bộ unit test tự động (`package.json` chưa có script `test`) | `package.json` | Bổ sung `tests/core.test.ts` chạy qua `node:test` + `tsx --test` ngay trong phiên này |
| MEET-01 | Trung bình | VinaMeet dùng WebRTC mesh (tối ưu <= 6–8 người), chưa có TURN mặc định | `server.ts:1125` | Hỗ trợ biến môi trường `TURN_URLS`/`TURN_USERNAME`/`TURN_CREDENTIAL`; SFU ở roadmap |
| RULES-01 | Thấp | `isValidStringList` trong `firestore.rules` chỉ kiểm phần tử `[0]` (giới hạn cú pháp Firestore Rules không có vòng lặp) | `firestore.rules` | Ghi nhận hạn chế nền tảng; validate thêm ở frontend/server |
| FORM-01 | Trung bình | Phát hiện qua unit test: `evaluateCell` trả `'#CYCLE!'` đúng cho vòng lặp trực tiếp (`=C2` ↔ `=C1`), nhưng phép cộng/trừ (`=C2+1` ↔ `=C1+1`) bị `toNumber()` ép `#CYCLE!` thành `0` trả về `2` | `src/utils/formulaEngine.ts` | Bổ sung lan truyền lỗi `#CYCLE!`/`#DIV/0!`/`#REF!` trong biểu thức số học ở đợt nâng cấp VinaSheet tiếp theo |

## 4. Điểm lưu ý về bản quyền/thương hiệu

- Các giao diện người dùng mới cần tiếp tục giữ nhất quán thương hiệu riêng VinaOffice AI (VinaDoc, VinaSheet, VinaSlide, VinaMeet, VinaPDF, VinaDrive, VinaBook, NetViet), tránh nhắc tên thương hiệu đối thủ.
