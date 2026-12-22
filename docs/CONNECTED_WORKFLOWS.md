# VINAOFFICE AI — CONNECTED WORKFLOWS (V4.2.0)

Tài liệu mô tả các luồng liên kết đối tượng xuyên suốt hệ sinh thái VinaOffice AI (`src/services/connectedObjectsService.ts`) tuân thủ phân quyền nghiêm ngặt.

## Nguyên tắc Cô lập Bảo mật (`UNIT_TEST_VERIFIED`)

- `canUserSeeObject(obj, actorUid, actorOrgId)`: Chỉ trả `true` nếu là chủ sở hữu (`ownerId === actorUid`), cùng công ty (`scope === 'company' && orgId === actorOrgId`), hoặc nằm trong `allowedViewerUids`.
- `getAuthorizedBacklinks(...)`: Chỉ trả các đối tượng liên kết mà người yêu cầu có quyền đọc.
- `filterAuthorizedRelations(...)` *(mới ở V4.2.0)*: Kiểm tra quyền đọc của **cả hai đầu** (`from` và `to`) trong mỗi cạnh quan hệ trước khi trả đồ thị workflow, ngăn rò rỉ tên/ID tài liệu cá nhân giữa các tài khoản cùng tổ chức.

## Luồng Liên kết Đã Xây dựng

| Workflow ID | Chuỗi bước | Trạng thái |
|---|---|---|
| `meeting_to_action` | VinaMeet → Biên bản (`vina_meet_notes`) → Đầu việc (`vina_task_hub`) → Trình duyệt (`vinaflow`) | `UNIT_TEST_VERIFIED` |
| `customer_to_contract` | VinaCRM Mini → Báo giá (`sales_quote`) → Hợp đồng (`vinadoc`) → Trình duyệt (`vinaflow`) | `UNIT_TEST_VERIFIED` |
| `doc_to_signed_pdf` (Smart Chain) | `word_to_pdf` → `pdf_toolkit` → `vina_batch_sign_zip` | `UNIT_TEST_VERIFIED` |
| `ocr_to_ledger` (Smart Chain) | `vina_ocr_table` → `data_cleaner` → `vat_ledger` | `UNIT_TEST_VERIFIED` |

## Ghi chú triển khai tiếp theo (`PLANNED`)
- Gắn sidebar Backlinks trực tiếp vào trong màn hình VinaDoc và VinaMeet ở bản tiếp theo.
