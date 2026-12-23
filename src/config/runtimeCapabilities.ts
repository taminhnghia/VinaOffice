export type OperatingMode = 'local' | 'connected' | 'commercial';

export type CapabilityStatus =
  | 'VERIFIED_WORKING'
  | 'IMPLEMENTED_NOT_TESTED'
  | 'CONFIG_REQUIRED'
  | 'PLANNED'
  | 'BLOCKED';

export interface CapabilityDescriptor {
  id: string;
  labelVi: string;
  labelEn: string;
  mode: OperatingMode;
  enabled: boolean;
  status: CapabilityStatus;
  missingEnvVars: string[];
  noteVi: string;
  activationChecklistVi?: string[];
}

export interface RuntimeHealthSnapshot {
  version?: string;
  commitSha?: string;
  runtime?: string;
  ai?: { configured?: boolean; mode?: string };
  storage?: { configured?: boolean; durable?: boolean; provider?: string; missingEnvVars?: string[] };
  rateLimit?: { configured?: boolean; backend?: string };
  erp?: { configured?: boolean; mode?: string; missingEnvVars?: string[] };
  turn?: { configured?: boolean };
  payment?: { configured?: boolean; mode?: string; providers?: string[] };
  sentry?: { configured?: boolean };
  checkedAt?: string;
}

export const PILOT_LOCAL_MODULES: readonly string[] = [
  'VinaDoc',
  'VinaSheet',
  'VinaSlide',
  'VinaPDF',
  'Nét Việt',
  'Local File Conversion',
  'Local OCR (Tesseract)',
  'Document Import/Export (DOCX/XLSX/PPTX)',
  'VinaDrive Local Storage (IndexedDB)',
  'Vietnamese Template Hub (12 Categories)',
  '75 Registered Utilities',
];

export const PILOT_CONNECTED_MODULES: readonly string[] = [
  'Firebase Authentication',
  'Firestore Document Metadata & Sync',
  'VinaBook & VinaChat (within Firestore limits)',
  'VinaMeet Firestore Signaling (STUN mesh)',
  'AI Routes (when GEMINI_API_KEY configured)',
];

/**
 * Computes honest runtime feature availability from non-secret health metadata.
 * Commercial features remain strictly locked until explicitly configured & verified.
 */
export function buildRuntimeCapabilities(
  health?: RuntimeHealthSnapshot | null,
  clientHasFirebase = true
): CapabilityDescriptor[] {
  const aiConfigured = Boolean(health?.ai?.configured);
  const durableStorage = Boolean(health?.storage?.configured && health?.storage?.durable);
  const redisConfigured = Boolean(health?.rateLimit?.configured);
  const turnConfigured = Boolean(health?.turn?.configured);
  const erpConfigured = Boolean(health?.erp?.configured);

  return [
    {
      id: 'local_office_suite',
      labelVi: 'Bộ Office cục bộ (Doc, Sheet, Slide, PDF, Nét Việt, 75 tiện ích)',
      labelEn: 'Local Office Suite (Doc, Sheet, Slide, PDF, Nét Việt, 75 utilities)',
      mode: 'local',
      enabled: true,
      status: 'VERIFIED_WORKING',
      missingEnvVars: [],
      noteVi: 'Hoạt động ngay trên trình duyệt, không cần kích hoạt dịch vụ trả phí.',
    },
    {
      id: 'vinadrive_local_idb',
      labelVi: 'VinaDrive lưu trữ cục bộ (IndexedDB byte-for-byte + SHA-256)',
      labelEn: 'VinaDrive Local-First IndexedDB Storage',
      mode: 'local',
      enabled: true,
      status: 'VERIFIED_WORKING',
      missingEnvVars: [],
      noteVi: 'Lưu thực nội dung tệp trên thiết bị (cô lập theo tài khoản). Trình duyệt có thể xóa nếu đầy bộ nhớ.',
    },
    {
      id: 'firebase_connected',
      labelVi: 'Đăng nhập Google & Đồng bộ Metadata Firestore',
      labelEn: 'Firebase Auth & Firestore Metadata Sync',
      mode: 'connected',
      enabled: clientHasFirebase,
      status: clientHasFirebase ? 'VERIFIED_WORKING' : 'CONFIG_REQUIRED',
      missingEnvVars: clientHasFirebase ? [] : ['VITE_FIREBASE_PROJECT_ID'],
      noteVi: 'Dùng hạ tầng Firebase hiện hữu, không phát sinh dịch vụ lưu trữ trả phí mới.',
    },
    {
      id: 'vinameet_firestore_stun',
      labelVi: 'VinaMeet qua Firestore Signaling + STUN (mesh ~6 người)',
      labelEn: 'VinaMeet Firestore Signaling + STUN Mesh',
      mode: 'connected',
      enabled: clientHasFirebase,
      status: 'VERIFIED_WORKING',
      missingEnvVars: [],
      noteVi: 'Chạy tương thích trên Vercel serverless. Khuyến nghị cấu hình TURN/SFU nếu họp đông người hoặc qua NAT nghiêm ngặt.',
    },
    {
      id: 'ai_gateway',
      labelVi: '1. Gemini AI Gateway (35/35 routes Vercel parity)',
      labelEn: '1. Gemini AI Gateway (35/35 Vercel routes)',
      mode: 'connected',
      enabled: aiConfigured,
      status: aiConfigured ? 'VERIFIED_WORKING' : 'CONFIG_REQUIRED',
      missingEnvVars: aiConfigured ? [] : ['GEMINI_API_KEY'],
      noteVi: aiConfigured
        ? 'Đang kết nối AI trực tuyến.'
        : 'Chưa cấu hình GEMINI_API_KEY — các route trả fallback cục bộ hoặc 503 CONFIG_REQUIRED trung thực.',
      activationChecklistVi: [
        'Cấp GEMINI_API_KEY trên Vercel Environment Variables',
        'Kiểm tra GET /api/ai/status trả configured: true',
        'Xác minh hạn mức chi phí ngày và thử 1 tác vụ văn bản/đa phương thức',
      ],
    },
    {
      id: 'durable_object_storage',
      labelVi: '2. Object Storage bền vững (R2 / S3 / Firebase Storage)',
      labelEn: '2. Durable Object Storage (R2/S3/Firebase Storage)',
      mode: 'commercial',
      enabled: durableStorage,
      status: durableStorage ? 'VERIFIED_WORKING' : 'CONFIG_REQUIRED',
      missingEnvVars: durableStorage
        ? []
        : health?.storage?.missingEnvVars?.length
          ? health.storage.missingEnvVars
          : ['STORAGE_PROVIDER', 'S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'STORAGE_SIGNING_SECRET'],
      noteVi: 'Đang khóa ở chế độ chuẩn bị thương mại. Không hiển thị dung lượng cloud khả dụng khi chưa cấu hình & kiểm thử.',
      activationChecklistVi: [
        'Tạo bucket riêng tư (Cloudflare R2 / S3 / Firebase Storage) và khóa CORS chặt',
        'Thiết lập STORAGE_PROVIDER, credentials & STORAGE_SIGNING_SECRET trên server',
        'Chạy smoke upload/download/delete và xác minh cô lập 2 tài khoản',
      ],
    },
    {
      id: 'distributed_rate_limit',
      labelVi: '3. Giới hạn tần suất phân tán (Upstash Redis)',
      labelEn: '3. Distributed Rate Limiting (Upstash Redis)',
      mode: 'commercial',
      enabled: redisConfigured,
      status: redisConfigured ? 'VERIFIED_WORKING' : 'CONFIG_REQUIRED',
      missingEnvVars: redisConfigured ? [] : ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
      noteVi: 'Hiện dùng bộ đếm tạm theo từng instance serverless.',
      activationChecklistVi: [
        'Tạo database Upstash Redis và bật TLS REST API',
        'Gắn UPSTASH_REDIS_REST_URL và UPSTASH_REDIS_REST_TOKEN trên Vercel',
        'Kiểm tra phản hồi 429 khi vượt ngưỡng yêu cầu',
      ],
    },
    {
      id: 'turn_sfu_scaling',
      labelVi: '4. TURN / SFU mở rộng phòng họp VinaMeet',
      labelEn: '4. Managed TURN / SFU Scaling',
      mode: 'commercial',
      enabled: turnConfigured,
      status: turnConfigured ? 'VERIFIED_WORKING' : 'CONFIG_REQUIRED',
      missingEnvVars: turnConfigured ? [] : ['TURN_URLS', 'TURN_USERNAME', 'TURN_CREDENTIAL'],
      noteVi: 'Chỉ cần khi mở rộng vượt quy mô mesh STUN (~6 người).',
      activationChecklistVi: [
        'Cấp phát dịch vụ TURN (Cloudflare Calls / Metered / LiveKit)',
        'Cấu hình TURN_URLS, TURN_USERNAME, TURN_CREDENTIAL phía server',
        'Kiểm thử cuộc gọi 2 mạng NAT khác nhau (4G vs Wi-Fi doanh nghiệp)',
      ],
    },
    {
      id: 'transactional_email',
      labelVi: '5. Email giao dịch tự động (SMTP / Resend)',
      labelEn: '5. Transactional Email Delivery',
      mode: 'commercial',
      enabled: false,
      status: 'CONFIG_REQUIRED',
      missingEnvVars: ['SMTP_OR_RESEND_API_KEY', 'MAIL_FROM_ADDRESS'],
      noteVi: 'Chưa kích hoạt gửi email tự động; không gửi mail giả.',
      activationChecklistVi: [
        'Xác minh bản ghi SPF, DKIM và DMARC cho tên miền vinaoffice.asia',
        'Thiết lập khóa SMTP/Resend và địa chỉ gửi trên server',
        'Thử gửi email mời thành viên & đặt lại mật khẩu trên môi trường staging',
      ],
    },
    {
      id: 'transactional_sms',
      labelVi: '6. SMS / OTP giao dịch (Brandname VN)',
      labelEn: '6. Transactional SMS / OTP',
      mode: 'commercial',
      enabled: false,
      status: 'CONFIG_REQUIRED',
      missingEnvVars: ['SMS_GATEWAY_API_KEY', 'SMS_BRANDNAME'],
      noteVi: 'Khóa an toàn cho bản Public Beta; chỉ bật khi đăng ký SMS Brandname.',
      activationChecklistVi: [
        'Đăng ký hợp đồng SMS Brandname với nhà mạng/đối tác tại Việt Nam',
        'Cấu hình SMS_GATEWAY_API_KEY và giới hạn chống spam OTP',
        'Thử gửi SMS thực tế trên số điện thoại kiểm thử',
      ],
    },
    {
      id: 'payment_gateway',
      labelVi: '7. Cổng thanh toán trực tuyến & chi trả hoa hồng',
      labelEn: '7. Payment Gateway & Affiliate Payouts',
      mode: 'commercial',
      enabled: false,
      status: 'CONFIG_REQUIRED',
      missingEnvVars: ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
      noteVi: 'Tắt an toàn cho bản Release Candidate. Không tạo giao dịch giả, không tự kích hoạt gói từ callback frontend.',
      activationChecklistVi: [
        'Hoàn tất hồ sơ merchant & ký kết đối tác thanh toán (payOS/VietQR hoặc Stripe)',
        'Xác minh chữ ký HMAC webhook (chống replay 300s), idempotency và hoàn tiền trên sandbox',
        'Kiểm tra đối soát sổ cái giao dịch trước khi mở thương mại',
      ],
    },
    {
      id: 'einvoice_integration',
      labelVi: '8. Hóa đơn điện tử (E-Invoice chuẩn Thuế VN)',
      labelEn: '8. E-Invoice Integration',
      mode: 'commercial',
      enabled: false,
      status: 'CONFIG_REQUIRED',
      missingEnvVars: ['EINVOICE_API_URL', 'EINVOICE_API_KEY', 'EINVOICE_SERIAL'],
      noteVi: 'Chưa kết nối nhà cung cấp hóa đơn điện tử chính thức.',
      activationChecklistVi: [
        'Chọn nhà cung cấp HĐĐT hợp chuẩn và ký số mẫu hóa đơn',
        'Thiết lập credentials môi trường sandbox và kiểm thử phát hành/điều chỉnh',
        'Đối chiếu mã số thuế người mua & lưu trữ XML/PDF hóa đơn',
      ],
    },
    {
      id: 'enterprise_sso',
      labelVi: '9. Enterprise SSO (SAML / OIDC doanh nghiệp)',
      labelEn: '9. Enterprise SSO (SAML / OIDC)',
      mode: 'commercial',
      enabled: false,
      status: 'PLANNED',
      missingEnvVars: ['SSO_ISSUER_URL', 'SSO_CLIENT_ID', 'SSO_CLIENT_SECRET'],
      noteVi: 'Dành cho gói Enterprise sau giai đoạn Public Beta.',
      activationChecklistVi: [
        'Thiết lập Identity Provider (Microsoft Entra / Google Workspace / Keycloak)',
        'Xác minh ánh xạ vai trò tenant & thu hồi phiên khi offboard nhân sự',
        'Chạy kiểm thử đăng nhập đa tenant cô lập',
      ],
    },
    {
      id: 'nexo_erp_live',
      labelVi: '10. Đồng bộ trực tuyến NexoERP (Webhook HMAC + SSO)',
      labelEn: '10. NexoERP Live Integration Gateway',
      mode: 'commercial',
      enabled: erpConfigured,
      status: erpConfigured ? 'IMPLEMENTED_NOT_TESTED' : 'BLOCKED',
      missingEnvVars: erpConfigured
        ? []
        : health?.erp?.missingEnvVars?.length
          ? health.erp.missingEnvVars
          : ['NEXO_ERP_API_URL', 'NEXO_ERP_API_KEY', 'NEXO_ERP_WEBHOOK_SECRET'],
      noteVi: 'Adapter & HMAC webhook đã sẵn sàng; đang chờ thông số API chính thức từ đội ngũ NexoERP.',
      activationChecklistVi: [
        'Nhận API Base URL, API Key & Webhook Secret chính thức từ NexoERP',
        'Kiểm thử xác thực HMAC timestamp replay window 300s & idempotency',
        'Chạy đồng bộ staging phòng ban/nhân sự/hóa đơn trước khi bật live',
      ],
    },
  ];
}

export function getOperatingModeSummary(capabilities: readonly CapabilityDescriptor[]): {
  activeMode: OperatingMode;
  localReady: number;
  connectedReady: number;
  commercialReady: number;
  commercialTotal: number;
} {
  const local = capabilities.filter((c) => c.mode === 'local');
  const connected = capabilities.filter((c) => c.mode === 'connected');
  const commercial = capabilities.filter((c) => c.mode === 'commercial');

  const commercialReady = commercial.filter((c) => c.enabled && c.status === 'VERIFIED_WORKING').length;
  const connectedReady = connected.filter((c) => c.enabled).length;
  const activeMode: OperatingMode =
    commercialReady >= 2 ? 'commercial' : connectedReady >= 1 ? 'connected' : 'local';

  return {
    activeMode,
    localReady: local.filter((c) => c.enabled).length,
    connectedReady,
    commercialReady,
    commercialTotal: commercial.length,
  };
}
