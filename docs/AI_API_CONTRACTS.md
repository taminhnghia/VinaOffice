# VINAOFFICE AI — AI API CONTRACTS (V4.2.0)

- **Tổng số route:** `35 / 35` parity giữa Express (`server.ts`) và Vercel Serverless (`api/ai/dispatch.ts` + `vercel.json` rewrites).
- **Phiên bản endpoint:** `APP_DEPLOYMENT_VERSION = '4.2.0'` · **Serverless count:** `12 / 12`.
- **Xác thực:** `authFetch` tự động gắn Firebase ID Token + refresh khi `401` + `timeoutMs` chuẩn.
- **Xử lý đa phương thức (`api/_lib/aiGateway.ts`):**
  - `extractBase64MediaPart`: tách binary payload thành `MultimodalMediaPart` (`{ kind, base64Data, mimeType }`, bỏ qua chuỗi ngắn `< 16` ký tự base64).
  - `stripBase64FromPayload`: thay thế chuỗi nhị phân `> 64` ký tự bằng `[binary:<len>chars_attached_multimodally]` để không làm tràn text prompt.
- **Hành vi trung thực khi thiếu `GEMINI_API_KEY`:**
  - Tuyệt đối không giả lập kết quả OCR/ID/dịch thuật/bóc băng/audio AI thành công.
  - Trả `503 CONFIG_REQUIRED` (`processedByAi: false`) trên các route yêu cầu AI đa phương thức thật.
  - Các route văn bản/gợi ý có thể trả `local_fallback` gắn nhãn rõ ràng.
- **Đã sửa hợp đồng schema:**
  - `ai/apex/translate`: chấp nhận `text | payload | content | entries`.
  - `ai/apex/nl2formula`: chấp nhận `query | prompt | question | text`.
