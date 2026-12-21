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
      labelVi: 'Vina AI Gateway (35/35 routes Vercel parity)',
      labelEn: 'Vina AI Gateway (35/35 Vercel routes)',
      mode: 'connected',
      enabled: aiConfigured,
      status: aiConfigured ? 'VERIFIED_WORKING' : 'CONFIG_REQUIRED',
      missingEnvVars: aiConfigured ? [] : ['GEMINI_API_KEY'],
      noteVi: aiConfigured
        ? 'Đang kết nối AI trực tuyến.'
        : 'Chưa cấu hình GEMINI_API_KEY — các route trả fallback cục bộ trung thực, không giả lập AI thành công.',
    },
    {
      id: 'durable_object_storage',
      labelVi: 'Object Storage bền vững (Cloudflare R2 / S3 / Firebase Storage)',
      labelEn: 'Durable Object Storage (R2/S3/Firebase Storage)',
      mode: 'commercial',
      enabled: durableStorage,
      status: durableStorage ? 'VERIFIED_WORKING' : 'CONFIG_REQUIRED',
      missingEnvVars: durableStorage
        ? []
        : health?.storage?.missingEnvVars?.length
          ? health.storage.missingEnvVars
          : ['STORAGE_PROVIDER', 'S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'STORAGE_SIGNING_SECRET'],
      noteVi: 'Đang khóa ở chế độ chuẩn bị thương mại. Không hiển thị dung lượng cloud khả dụng khi chưa cấu hình & kiểm thử.',
    },
    {
      id: 'distributed_rate_limit',
      labelVi: 'Giới hạn tần suất phân tán (Upstash Redis)',
      labelEn: 'Distributed Rate Limiting (Upstash Redis)',
      mode: 'commercial',
      enabled: redisConfigured,
      status: redisConfigured ? 'VERIFIED_WORKING' : 'CONFIG_REQUIRED',
      missingEnvVars: redisConfigured ? [] : ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
      noteVi: 'Hiện dùng bộ đếm tạm theo từng instance.',
    },
    {
      id: 'turn_sfu_scaling',
      labelVi: 'TURN / SFU mở rộng phòng họp VinaMeet',
      labelEn: 'Managed TURN / SFU Scaling',
      mode: 'commercial',
      enabled: turnConfigured,
      status: turnConfigured ? 'VERIFIED_WORKING' : 'CONFIG_REQUIRED',
      missingEnvVars: turnConfigured ? [] : ['TURN_URLS', 'TURN_USERNAME', 'TURN_CREDENTIAL'],
      noteVi: 'Chỉ cần khi mở rộng vượt quy mô mesh STUN.',
    },
    {
      id: 'payment_and_billing',
      labelVi: 'Cổng thanh toán, hóa đơn điện tử & chi trả hoa hồng',
      labelEn: 'Payment Gateway, E-Invoice & Affiliate Payouts',
      mode: 'commercial',
      enabled: false,
      status: 'CONFIG_REQUIRED',
      missingEnvVars: ['PAYMENT_GATEWAY_PROVIDER', 'PAYMENT_WEBHOOK_SECRET', 'EINVOICE_API_URL'],
      noteVi: 'Tắt an toàn cho bản Stable Pilot. Không tạo giao dịch giả hoặc tự chi trả hoa hồng.',
    },
    {
      id: 'email_sms_notifications',
      labelVi: 'Gửi Email / SMS giao dịch tự động',
      labelEn: 'Transactional Email / SMS Delivery',
      mode: 'commercial',
      enabled: false,
      status: 'CONFIG_REQUIRED',
      missingEnvVars: ['SMTP_OR_RESEND_API_KEY', 'SMS_GATEWAY_API_KEY'],
      noteVi: 'Sẵn sàng tích hợp adapter khi kích hoạt thương mại.',
    },
    {
      id: 'enterprise_sso',
      labelVi: 'Enterprise SSO (SAML / OIDC doanh nghiệp)',
      labelEn: 'Enterprise SSO (SAML / OIDC)',
      mode: 'commercial',
      enabled: false,
      status: 'PLANNED',
      missingEnvVars: ['SSO_ISSUER_URL', 'SSO_CLIENT_ID', 'SSO_CLIENT_SECRET'],
      noteVi: 'Dành cho gói Enterprise sau giai đoạn Pilot.',
    },
    {
      id: 'nexo_erp_live',
      labelVi: 'Đồng bộ trực tuyến NexoERP (Webhook HMAC + SSO)',
      labelEn: 'NexoERP Live Integration Gateway',
      mode: 'commercial',
      enabled: erpConfigured,
      status: erpConfigured ? 'IMPLEMENTED_NOT_TESTED' : 'BLOCKED',
      missingEnvVars: erpConfigured
        ? []
        : health?.erp?.missingEnvVars?.length
          ? health.erp.missingEnvVars
          : ['NEXO_ERP_API_URL', 'NEXO_ERP_API_KEY', 'NEXO_ERP_WEBHOOK_SECRET'],
      noteVi: 'Adapter & HMAC webhook đã sẵn sàng; đang chờ thông số API chính thức từ đội ngũ NexoERP.',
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
