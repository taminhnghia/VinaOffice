import {
  buildCorsHeaders,
  checkDistributedRateLimit,
  emitSecurityAudit,
  getDistributedLimitStatus,
  parseBearerToken,
  verifyFirebaseIdToken,
} from './auth.ts';
import {
  AI_MODEL_REGISTRY,
  extractBase64MediaPart,
  getAiGatewayStatus,
  getRecentAiCostSummary,
  runMultimodalAiInteraction,
  runStructuredAiInteraction,
  stripBase64FromPayload,
  type AiTaskTier,
  type MultimodalMediaPart,
} from './aiGateway.ts';
import {
  ALLOWED_MEDIA_MIME_EXT,
  createSignedStorageToken,
  getStorageReadiness,
  putObjectViaAdapter,
  sanitizeStorageKey,
} from './storageAdapter.ts';
import {
  DEFAULT_SIGNED_DOWNLOAD_TTL_SEC,
  ALLOWED_STORAGE_MODULES,
  buildServerControlledObjectKey,
  createSupabaseStorageProvider,
  evaluateQuotaAlertLevel,
  getRecentStorageAudits,
  recordStorageAudit,
  sanitizeFolderSegment,
  validateUploadFileSpec,
  type StorageModuleId,
  type SupabaseStorageProvider,
} from './supabaseStorageProvider.ts';
import {
  MAX_ACL_GRANTS_PER_FILE,
  UPLOAD_INTENT_TTL_MS,
  evaluateStorageFileAccess,
  generateUploadIntentId,
  normalizeMinWorkspaceRole,
  normalizeVisibility,
  resolveRuntimeStorageMetadataRepository,
  storageObjectDocId,
  verifyUploadedMimeCompatibility,
  type FileAclRole,
  type StorageAclGrant,
  type StorageMetadataRepository,
  type StorageObjectAclRecord,
  type StorageUploadIntent,
} from './storageAccessControl.ts';
import {
  enqueueIdempotentErpEvent,
  getNexoErpStatus,
  verifyNexoWebhookSignature,
  type ErpEventType,
} from './nexoErpGateway.ts';
import { getEmailReadiness, sendTransactionalEmailSafely } from './emailAdapter.ts';
import {
  cancelPayosPaymentLink,
  createPayosCheckoutOrder,
  getPaymentGatewayReadiness,
  processPayosWebhookTransaction,
} from './payosAdapter.ts';
import {
  getPaymentPersistenceReadiness,
} from './paymentStore.ts';
import {
  probePaymentRepositoryHealth,
  resolveRuntimePaymentStore,
} from './paymentRepositoryFactory.ts';
import {
  authorizeOrgBillingAction,
  defaultDemoOrgDirectory,
  resolveAuthorizedOrgIdsForUser,
} from './orgAuthz.ts';
import {
  evaluateCommercialReadiness,
  getOwnerAdminEmailAllowlist,
  isAuthorizedOwnerAdmin,
  mapReadinessToAdminStatus,
} from './readinessState.ts';
import type { BillingCycle } from '../../src/services/paymentFoundationService.ts';
import type { SubscriptionPlanId } from '../../src/services/subscriptionService.ts';
import { getEcosystemPartnerStatuses } from './ecosystemContracts.ts';
import {
  ALL_ECOSYSTEM_SCOPES,
  TIM_ECOSYSTEM_APPS,
  addRuntimeCredential,
  checkScopedRateLimit,
  detectExistingConnections,
  evaluateAutomationWorkflow,
  getRuntimeCredentials,
  issueScopedApiCredential,
  revokeRuntimeCredential,
  runtimeEcosystemEventBus,
  validateAndMapSheetBatch,
  validateWebhookEndpointUrl,
  verifyEcosystemWebhookSignature,
  verifyScopedApiCredential,
  type AutomationTriggerType,
  type EcosystemPermissionScope,
  type ScopedApiCredentialRecord,
  type SheetSchemaFieldMapping,
  type TimEcosystemAppId,
} from './timEcosystemConnect.ts';
import {
  buildXlsxRoundtripContract,
  exportSheetToSafeCsv,
  parseRfc4180Csv,
  planControlledTwoWaySync,
  searchAndFilterSheet,
  type SheetBatchOperation,
  type SheetFilterPredicate,
  type SheetSyncConflictPolicy,
} from './vinasheetDataApi.ts';
import {
  resolveRuntimeVinaSheetRepository,
  type AsyncVinaSheetRepository,
} from './vinasheetDurableRepo.ts';
import {
  SOCIVI_API_VERSION,
  SOCIVI_AUTO_PUBLISH_ALLOWED,
  SOCIVI_MASTER_SCHEMA_FIELDS,
  buildControlledSociviSyncBatch,
  buildSociviCoexistencePreview,
  guardSociviDuplicatePublish,
  type SociviMasterDataRow,
  type SociviSourceMode,
} from './sociviDataConnect.ts';
import {
  BACKUP_RECOVERY_PROCEDURES,
  buildDriveDocsConnectSummary,
  buildTimTechHubIntegrationSummary,
  issueDriveOrDocReference,
} from './ecosystemSuitesV493.ts';
import { APPLICATION_REGISTRY_SUMMARY, DATA_RETENTION_POLICY, FEATURE_FLAGS_DEFAULTS, MASTER_DATA_VERSION, getMasterPlanCatalog } from '../../src/config/masterData.ts';
import { DEMO_ENVIRONMENT_BANNER_VI, defaultDemoWorkspaceStore, isDemoModeActive } from '../../src/demo/demoEnvironment.ts';
import {
  completeMailOAuthCallback,
  disconnectMailAccountSafely,
  discoverMailProvider,
  executeSendJobSafely,
  getMailIntegrationsRegistry,
  getMailSetupCenterStatus,
  initiateMailOAuthConnection,
  processClaimedSyncJob,
  resolveAndValidateMailHost,
  runBoundedSyncJob,
  runHybridFederatedSearch,
  syncCalendarOrContactsForAccount,
  testAndSendViaSmtp,
  testImapConnectionAndListFolders,
  validateImapSmtpServerConfig,
} from './mailServer.ts';
import { hashOAuthState, resolveMailRepository } from './mailRepository.ts';
import { loadMailEncryptionKeyRing, timingSafeEquals } from './mailCryptoAndSsrf.ts';
import { generateDeterministicMessageId } from './mailCryptoAndSsrf.ts';

export const APP_DEPLOYMENT_VERSION = '4.8.0';
export const SERVERLESS_FUNCTION_COUNT = 12;

export type RouteAuthPolicy = 'require_auth' | 'optional_auth' | 'public' | 'hmac_webhook';

export interface AiRouteDefinition {
  route: string; // relative path without leading /api/, e.g., 'ai/word'
  method: 'GET' | 'POST';
  authPolicy: RouteAuthPolicy;
  tier: AiTaskTier;
  rateLimitPerMin: number;
  timeoutMs: number;
  multimodal?: boolean;
  requiredAnyField?: string[];
  systemGoalVi: string;
  fallbackSummaryVi: string;
  hasDedicatedFile?: boolean;
}

/**
 * Single source of truth for all 35 /api/ai/* routes (28 dispatched + 7 dedicated serverless files).
 */
export const ALL_AI_ROUTE_DEFINITIONS: readonly AiRouteDefinition[] = [
  // 7 dedicated existing Vercel serverless files
  { route: 'ai/bilingual-contract', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Đối chiếu hợp đồng song ngữ Anh–Việt', fallbackSummaryVi: 'Cần GEMINI_API_KEY để đối chiếu song ngữ nâng cao.', hasDedicatedFile: true },
  { route: 'ai/knowledge', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 30, timeoutMs: 22_000, systemGoalVi: 'Hỏi đáp kho tri thức có kiểm chứng trích dẫn', fallbackSummaryVi: 'Trả về trích dẫn khớp từ khóa cục bộ.', hasDedicatedFile: true },
  { route: 'ai/phone-scan', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 25, timeoutMs: 20_000, multimodal: true, systemGoalVi: 'Nhận dạng tài liệu chụp từ điện thoại', fallbackSummaryVi: 'Gợi ý dùng OCR cục bộ Tesseract trong trình duyệt.', hasDedicatedFile: true },
  { route: 'ai/status', method: 'GET', authPolicy: 'public', tier: 'fast', rateLimitPerMin: 120, timeoutMs: 5_000, systemGoalVi: 'Kiểm tra trạng thái AI Gateway và route parity', fallbackSummaryVi: 'Luôn sẵn sàng.', hasDedicatedFile: true },
  { route: 'ai/transcribe', method: 'POST', authPolicy: 'optional_auth', tier: 'audio', rateLimitPerMin: 15, timeoutMs: 30_000, multimodal: true, systemGoalVi: 'Chuyển giọng nói thành văn bản', fallbackSummaryVi: 'Dùng Web Speech API trình duyệt khi chưa có API key.', hasDedicatedFile: true },
  { route: 'ai/tts', method: 'POST', authPolicy: 'optional_auth', tier: 'tts', rateLimitPerMin: 30, timeoutMs: 20_000, systemGoalVi: 'Đọc văn bản tiếng Việt thành giọng nói', fallbackSummaryVi: 'Dùng SpeechSynthesis cục bộ trên thiết bị.', hasDedicatedFile: true },
  { route: 'ai/tts-stream', method: 'GET', authPolicy: 'optional_auth', tier: 'tts', rateLimitPerMin: 30, timeoutMs: 25_000, systemGoalVi: 'Luồng âm thanh đọc văn bản TTS', fallbackSummaryVi: 'Dùng SpeechSynthesis cục bộ trên thiết bị.', hasDedicatedFile: true },

  // 28 dispatched serverless routes via api/ai/dispatch.ts (aligned with frontend contracts)
  { route: 'ai/word', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 30, timeoutMs: 22_000, requiredAnyField: ['prompt', 'instruction', 'text', 'content'], systemGoalVi: 'Soạn thảo & biên tập văn bản VinaDoc', fallbackSummaryVi: 'Đã tạo dàn ý văn bản mẫu cục bộ để bạn chỉnh sửa ngay.' },
  { route: 'ai/word-copilot', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 40, timeoutMs: 18_000, systemGoalVi: 'Trợ lý ngữ cảnh VinaDoc Copilot', fallbackSummaryVi: 'Đã tạo bản nháp gợi ý cục bộ; kiểm tra lại trước khi áp dụng.' },
  { route: 'ai/word-proofing', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 35, timeoutMs: 18_000, requiredAnyField: ['text', 'content'], systemGoalVi: 'Rà soát chính tả & văn phong tiếng Việt', fallbackSummaryVi: 'Đã kiểm tra khoảng trắng kép và chuẩn dấu câu cơ bản cục bộ.' },
  { route: 'ai/word-redline', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 22_000, systemGoalVi: 'Đánh dấu sửa đổi & gợi ý điều khoản Redline', fallbackSummaryVi: 'Chưa cấu hình AI — vui lòng dùng so sánh phiên bản cục bộ.' },
  { route: 'ai/word-to-slides', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Chuyển tài liệu Word sang dàn ý VinaSlide', fallbackSummaryVi: 'Đã tách cấu trúc tiêu đề/đoạn văn thành slide cục bộ.' },
  { route: 'ai/excel', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 30, timeoutMs: 20_000, systemGoalVi: 'Hỗ trợ phân tích bảng tính VinaSheet', fallbackSummaryVi: 'Đã tạo gợi ý cấu trúc bảng/công thức cơ bản cục bộ.' },
  { route: 'ai/excel-copilot', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 40, timeoutMs: 18_000, systemGoalVi: 'Trợ lý công thức & làm sạch VinaSheet', fallbackSummaryVi: 'Gợi ý hàm SUM, AVERAGE, IF, XLOOKUP hoặc bộ kiểm lỗi cục bộ.' },
  { route: 'ai/excel-ocr', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 20, timeoutMs: 28_000, multimodal: true, systemGoalVi: 'Trích xuất bảng tính từ ảnh chụp', fallbackSummaryVi: 'Chưa cấu hình GEMINI_API_KEY cho OCR bảng AI — hãy dùng Tesseract cục bộ.' },
  { route: 'ai/excel-to-doc', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 22_000, systemGoalVi: 'Sinh báo cáo văn bản từ dữ liệu VinaSheet', fallbackSummaryVi: 'Đã tạo khung báo cáo tóm tắt số liệu cục bộ.' },
  { route: 'ai/slides', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 25, timeoutMs: 25_000, systemGoalVi: 'Tạo cấu trúc bài thuyết trình VinaSlide', fallbackSummaryVi: 'Đã dựng khung slide chuẩn gồm Mở đầu, Nội dung chính, Kết luận.' },
  { route: 'ai/doc-to-slides', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Chuyển đổi tài liệu bất kỳ sang VinaSlide', fallbackSummaryVi: 'Đã tách nội dung thành các slide ngắn gọn theo đoạn.' },
  { route: 'ai/meeting-minutes', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 25, timeoutMs: 28_000, multimodal: true, systemGoalVi: 'Tạo biên bản cuộc họp & đầu việc', fallbackSummaryVi: 'Đã trích xuất khung biên bản từ văn bản ghi chép cục bộ.' },
  { route: 'ai/meeting-diarize', method: 'POST', authPolicy: 'optional_auth', tier: 'audio', rateLimitPerMin: 15, timeoutMs: 30_000, multimodal: true, systemGoalVi: 'Phân tách người nói trong cuộc họp', fallbackSummaryVi: 'Chưa cấu hình GEMINI_API_KEY để phân tách người nói từ âm thanh.' },
  { route: 'ai/ocr-extract', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 25, timeoutMs: 28_000, multimodal: true, systemGoalVi: 'Trích xuất văn bản OCR đa định dạng', fallbackSummaryVi: 'Chưa cấu hình GEMINI_API_KEY cho OCR AI — hãy chuyển sang OCR Tesseract cục bộ.' },
  { route: 'ai/batch-invoice-ocr', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 15, timeoutMs: 30_000, multimodal: true, systemGoalVi: 'Quét hóa đơn hàng loạt', fallbackSummaryVi: 'Chưa cấu hình GEMINI_API_KEY cho OCR hóa đơn hàng loạt.' },
  { route: 'ai/vat-invoice-scan', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 20, timeoutMs: 28_000, multimodal: true, systemGoalVi: 'Bóc tách hóa đơn GTGT/VAT Việt Nam', fallbackSummaryVi: 'Chưa cấu hình GEMINI_API_KEY — vui lòng đối chiếu MST và số tiền thủ công.' },
  { route: 'ai/id-extract', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 20, timeoutMs: 28_000, multimodal: true, systemGoalVi: 'Trích xuất thông tin giấy tờ tùy thân CCCD/CMND', fallbackSummaryVi: 'Chưa cấu hình GEMINI_API_KEY — hệ thống không lưu ảnh giấy tờ lên server.' },
  { route: 'ai/legal-contract-audit', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 15, timeoutMs: 28_000, systemGoalVi: 'Rà soát rủi ro điều khoản hợp đồng', fallbackSummaryVi: 'Đã chạy kiểm tra từ khóa điều khoản bắt buộc — chỉ mang tính tham khảo.' },
  { route: 'ai/email-draft', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 35, timeoutMs: 18_000, systemGoalVi: 'Soạn thảo email công việc chuyên nghiệp', fallbackSummaryVi: 'Đã dựng khung email lịch sự gồm Lời chào, Nội dung chính và Chữ ký.' },
  { route: 'ai/study-assistant', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 30, timeoutMs: 22_000, systemGoalVi: 'Trợ lý học tập, giải thích bài giảng & tạo câu hỏi ôn tập', fallbackSummaryVi: 'Đã tạo dàn ý ôn tập cục bộ theo chủ đề đầu vào.' },
  { route: 'ai/voice-to-form', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 25, timeoutMs: 20_000, multimodal: true, systemGoalVi: 'Chuyển lời nói thành dữ liệu biểu mẫu', fallbackSummaryVi: 'Đã tách các cặp trường dữ liệu cơ bản từ văn bản.' },
  { route: 'ai/chat-to-action', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 35, timeoutMs: 18_000, systemGoalVi: 'Chuyển hội thoại VinaChat thành đầu việc VinaTask', fallbackSummaryVi: 'Đã trích xuất các dòng có mốc thời gian/từ khóa hành động cục bộ.' },
  { route: 'ai/weekly-to-monthly', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Tổng hợp báo cáo tuần thành báo cáo tháng', fallbackSummaryVi: 'Đã gộp nội dung các tuần theo mục Thành tựu, Vấn đề, Kế hoạch.' },
  { route: 'ai/support', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 40, timeoutMs: 18_000, systemGoalVi: 'Hỗ trợ sử dụng tính năng VinaOffice AI', fallbackSummaryVi: 'Trả về hướng dẫn nhanh cục bộ từ danh mục tính năng.' },
  { route: 'ai/apex/translate', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 35, timeoutMs: 22_000, requiredAnyField: ['text', 'payload', 'content', 'entries'], systemGoalVi: 'Dịch thuật văn bản/slide/sheet đa ngôn ngữ', fallbackSummaryVi: 'Chưa cấu hình GEMINI_API_KEY để dịch tự động chất lượng cao.' },
  { route: 'ai/apex/doc-qa', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 25, timeoutMs: 25_000, systemGoalVi: 'Hỏi đáp sâu trên nội dung tài liệu đang mở', fallbackSummaryVi: 'Đã tìm đoạn văn khớp từ khóa cục bộ trong tài liệu.' },
  { route: 'ai/apex/nl2formula', method: 'POST', authPolicy: 'optional_auth', tier: 'fast', rateLimitPerMin: 40, timeoutMs: 18_000, requiredAnyField: ['query', 'prompt', 'question', 'text'], systemGoalVi: 'Chuyển mô tả tiếng Việt sang công thức VinaSheet', fallbackSummaryVi: 'Đã khớp mẫu công thức thông dụng (SUM/AVERAGE/IF/COUNTIF) cục bộ.' },
  { route: 'ai/apex/slide-apex', method: 'POST', authPolicy: 'optional_auth', tier: 'reasoning', rateLimitPerMin: 20, timeoutMs: 25_000, systemGoalVi: 'Thiết kế & tối ưu nội dung VinaSlide Apex', fallbackSummaryVi: 'Đã tạo gợi ý bố cục slide & ghi chú diễn giả cục bộ.' },
];

export const DISPATCHED_AI_ROUTE_MAP = new Map<string, AiRouteDefinition>(
  ALL_AI_ROUTE_DEFINITIONS.filter((r) => !r.hasDedicatedFile).map((r) => [r.route, r])
);

const STRICT_MEDIA_CONFIG_REQUIRED_ROUTES = new Set([
  'ai/excel-ocr',
  'ai/ocr-extract',
  'ai/batch-invoice-ocr',
  'ai/vat-invoice-scan',
  'ai/id-extract',
  'ai/meeting-diarize',
]);

/**
 * Verifies strict personal-owner storage key prefixes ONLY.
 *
 * V4.8.2 Security Invariant:
 * Workspace membership NEVER grants blanket prefix access to all files in a workspace.
 * Any `workspaces/...` object MUST be authorized via `evaluateStorageFileAccess()`
 * against the live Firestore `storageObjects` record and live Firestore membership.
 */
export function isAuthorizedForStorageKey(
  actorUid: string,
  rawKey: string,
  _ignoredWorkspaceIds: string[] = []
): boolean {
  const safeKey = sanitizeStorageKey(rawKey);
  if (!safeKey || !actorUid) return false;
  const uid = actorUid.trim();
  if (!uid || uid.includes('/') || uid.includes('..')) return false;
  if (safeKey.startsWith('workspaces/')) return false;
  const allowedPersonalPrefixes = [
    `users/${uid}/`,
    `drive/${uid}/`,
    `vinabook/media/${uid}/`,
  ];
  return allowedPersonalPrefixes.some((prefix) => safeKey.startsWith(prefix));
}

function jsonResponse(body: unknown, status: number, origin: string | null, methods = 'GET, POST, OPTIONS'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...buildCorsHeaders(origin, methods),
    },
  });
}

function collectMediaParts(body: Record<string, unknown>): MultimodalMediaPart[] {
  const parts: MultimodalMediaPart[] = [];
  const img = extractBase64MediaPart(body.imageBase64 || body.image, String(body.mimeType || 'image/png'), 'image');
  if (img) parts.push(img);
  const file = extractBase64MediaPart(body.fileBase64 || body.fileData, String(body.mimeType || 'application/pdf'), 'document');
  if (file) parts.push(file);
  const audio = extractBase64MediaPart(body.audioBase64 || body.audio, String(body.mimeType || 'audio/webm'), 'audio');
  if (audio) parts.push(audio);
  return parts;
}

function buildLocalFallbackPayload(def: AiRouteDefinition, body: Record<string, unknown>): Record<string, unknown> {
  const inputText = String(
    body.prompt || body.query || body.text || body.transcript || body.content || body.question || body.instruction || ''
  ).trim();

  const base = {
    ok: true,
    fallback: true,
    processedByAi: false,
    mode: 'local_fallback',
    route: `/api/${def.route}`,
    message: `${def.fallbackSummaryVi} (Chưa cấu hình GEMINI_API_KEY trên máy chủ.)`,
    model: 'local-heuristic',
  };

  if (def.route === 'ai/apex/nl2formula') {
    const lower = inputText.toLowerCase();
    let formula = '=SUM(A1:A10)';
    if (/trung bình|average|avg/.test(lower)) formula = '=AVERAGE(A1:A10)';
    else if (/đếm|count/.test(lower)) formula = '=COUNTIF(A1:A10, ">0")';
    else if (/nếu|if|lớn hơn/.test(lower)) formula = '=IF(A1>0, "Đạt", "Chưa đạt")';
    else if (/tối đa|lớn nhất|max/.test(lower)) formula = '=MAX(A1:A10)';
    else if (/nhỏ nhất|tối thiểu|min/.test(lower)) formula = '=MIN(A1:A10)';
    return { ...base, formula, explanation: 'Công thức gợi ý cục bộ theo từ khóa tiếng Việt.' };
  }

  if (def.route === 'ai/apex/translate') {
    const entries = Array.isArray(body.payload) ? body.payload : Array.isArray(body.entries) ? body.entries : [];
    return {
      ...base,
      ok: false,
      code: 'CONFIG_REQUIRED',
      mode: body.mode || 'doc',
      targetLang: body.targetLang || 'en',
      translations: entries,
      translatedText: '',
      error: 'Chưa cấu hình GEMINI_API_KEY để thực hiện dịch thuật tự động.',
    };
  }

  if (def.route === 'ai/word-proofing') {
    const issues: Array<{ original: string; suggestion: string; reason: string }> = [];
    if (/  +/.test(inputText)) {
      issues.push({ original: '  ', suggestion: ' ', reason: 'Khoảng trắng thừa liên tiếp.' });
    }
    if (/\s+[.,;:!?]/.test(inputText)) {
      issues.push({ original: ' ,', suggestion: ',', reason: 'Không đặt khoảng trắng trước dấu câu.' });
    }
    return {
      ...base,
      issues,
      correctedText: inputText.replace(/  +/g, ' ').replace(/\s+([.,;:!?])/g, '$1'),
    };
  }

  if (def.route === 'ai/legal-contract-audit') {
    const checks = [
      { clause: 'Thanh toán', found: /thanh toán|chuyển khoản|hạn trả/i.test(inputText) },
      { clause: 'Phạt vi phạm', found: /phạt|bồi thường|vi phạm/i.test(inputText) },
      { clause: 'Bảo mật (NDA)', found: /bảo mật|không tiết lộ|confidential/i.test(inputText) },
      { clause: 'Giải quyết tranh chấp', found: /tranh chấp|tòa án|trọng tài/i.test(inputText) },
      { clause: 'Chấm dứt hợp đồng', found: /chấm dứt|hủy bỏ|bất khả kháng/i.test(inputText) },
    ];
    const missing = checks.filter((c) => !c.found).map((c) => c.clause);
    return {
      ...base,
      riskLevel: missing.length >= 3 ? 'high' : missing.length >= 1 ? 'medium' : 'low',
      checks,
      missingClauses: missing,
      disclaimer: 'Kết quả quét từ khóa tự động chỉ mang tính tham khảo, không thay thế tư vấn pháp lý.',
    };
  }

  if (def.route === 'ai/chat-to-action' || def.route === 'ai/meeting-minutes') {
    const lines = inputText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 4);
    const actionItems = lines
      .filter((l) => /(cần|phải|giao|hoàn thành|gửi|deadline|hạn|todo|action)/i.test(l))
      .slice(0, 8)
      .map((title, idx) => ({ id: `local_${idx + 1}`, title, owner: '', dueDate: '', priority: 'medium' }));
    return {
      ...base,
      transcript: inputText,
      summary: lines.slice(0, 4).join(' '),
      actionItems,
      decisions: [],
    };
  }

  if (def.route === 'ai/slides' || def.route === 'ai/doc-to-slides' || def.route === 'ai/word-to-slides' || def.route === 'ai/apex/slide-apex') {
    const title = inputText.slice(0, 60) || 'Bài thuyết trình mới';
    return {
      ...base,
      slides: [
        { title, bullets: ['Tổng quan & mục tiêu chính', 'Thời gian thực hiện & người phụ trách'] },
        { title: 'Nội dung trọng tâm', bullets: ['Phân tích hiện trạng', 'Đề xuất giải pháp khả thi'] },
        { title: 'Kết luận & Hành động tiếp theo', bullets: ['Mốc tiến độ', 'Phân công nhân sự'] },
      ],
    };
  }

  if (def.route === 'ai/weekly-to-monthly') {
    return {
      ...base,
      title: 'Báo cáo tổng hợp tháng (Bản nháp cục bộ)',
      sections: [
        { heading: 'Kết quả nổi bật', content: inputText.slice(0, 400) || 'Bổ sung các đầu việc đã hoàn tất trong tháng.' },
        { heading: 'Vấn đề & Rủi ro', content: 'Rà soát các mốc trễ hạn và điểm nghẽn liên phòng ban.' },
        { heading: 'Kế hoạch tháng tới', content: 'Chốt OKR/KPI và phân bổ nguồn lực ưu tiên.' },
      ],
    };
  }

  if (def.route === 'ai/email-draft') {
    return {
      ...base,
      subject: inputText ? `Trao đổi: ${inputText.slice(0, 50)}` : 'Trao đổi công việc',
      body: `Kính gửi Anh/Chị,\n\n${inputText || '[Nhập nội dung chính cần trao đổi]'}\n\nTrân trọng,`,
    };
  }

  return {
    ...base,
    text: inputText
      ? `[Bản nháp cục bộ] ${def.systemGoalVi}: ${inputText.slice(0, 320)}`
      : `[Bản nháp cục bộ] ${def.systemGoalVi}.`,
  };
}

export interface DispatchApiDeps {
  storageMetaRepo?: StorageMetadataRepository;
  supabaseProvider?: SupabaseStorageProvider;
  sheetDataRepo?: AsyncVinaSheetRepository;
  verifyToken?: typeof verifyFirebaseIdToken;
  env?: NodeJS.ProcessEnv;
}

export async function dispatchApiRoute(
  request: Request,
  rawRoute: string,
  deps?: DispatchApiDeps
): Promise<Response> {
  const origin = request.headers.get('origin');
  const route = String(rawRoute || '').replace(/^\/+|\/+$/g, '').replace(/^api\//, '');
  const tokenVerifier = deps?.verifyToken ?? verifyFirebaseIdToken;
  const activeEnv = deps?.env ?? process.env;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(origin, 'GET, POST, OPTIONS') });
  }

  // ---- Non-AI Serverless Endpoints ----
  if (route === 'health') {
    const turnUrls = String(process.env.TURN_URLS || process.env.VITE_TURN_URLS || '').trim();
    const turnConfigured = Boolean(turnUrls && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL);
    const ai = getAiGatewayStatus();
    const storage = getStorageReadiness();
    const rateLimit = getDistributedLimitStatus();
    const erp = getNexoErpStatus();
    const email = getEmailReadiness();
    const paymentReadiness = getPaymentGatewayReadiness();
    const sentryConfigured = Boolean(String(process.env.SENTRY_DSN || '').trim());
    const commercial = evaluateCommercialReadiness({
      storageDurable: Boolean(storage.durable),
      rateLimitConfigured: Boolean(rateLimit.configured),
      aiConfigured: Boolean(ai.configured),
      paymentState: paymentReadiness.state,
      emailState: email.state,
      monitoringState: sentryConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED',
      turnConfigured,
      erpConfigured: Boolean(erp.configured),
    });
    const commitSha = String(
      process.env.VERCEL_GIT_COMMIT_SHA || process.env.GIT_COMMIT_SHA || process.env.COMMIT_SHA || 'local-dev'
    ).slice(0, 40);

    return jsonResponse(
      {
        ok: true,
        version: APP_DEPLOYMENT_VERSION,
        commitSha,
        runtime: 'vercel-serverless',
        service: 'vinaoffice-ai',
        serverlessFunctionCount: SERVERLESS_FUNCTION_COUNT,
        ai,
        storage,
        rateLimit,
        turn: { configured: turnConfigured, requiredForOfficeCommercial: false },
        erp: { configured: erp.configured, requiredForOfficeCommercial: false },
        email: {
          configured: email.configured,
          provider: email.provider,
          state: email.state,
          mode: email.mode,
          transportAvailable: email.transportAvailable,
          missingEnvVars: email.missingEnvKeys,
        },
        payment: {
          configured: paymentReadiness.configured,
          state: paymentReadiness.state,
          mode: paymentReadiness.mode,
          liveEnabled: paymentReadiness.liveEnabled,
          integrationVerified: paymentReadiness.integrationVerified,
          stripeState: paymentReadiness.stripeState,
          persistenceBackend: paymentReadiness.persistenceBackend,
          persistenceDurable: paymentReadiness.persistenceDurable,
          persistenceVerified: paymentReadiness.persistenceVerified,
          ownerApproved: paymentReadiness.ownerApproved,
          allowsProductionCheckout: paymentReadiness.allowsProductionCheckout,
          repositoryMode: resolveRuntimePaymentStore().mode,
          providers: ['payos', 'stripe', 'manual_bank_transfer'],
        },
        sentry: {
          configured: sentryConfigured,
        },
        operatingModes: {
          local: true,
          connected: true,
          coreOfficeReady: commercial.coreOfficeReady,
          commercialReady: commercial.commercialReady,
          blockers: commercial.blockers,
        },
        aiRoutesTotal: ALL_AI_ROUTE_DEFINITIONS.length,
        timestamp: new Date().toISOString(),
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'storage/status') {
    return jsonResponse(getStorageReadiness(), 200, origin, 'GET, OPTIONS');
  }

  if (route === 'meet/ice-config') {
    const turnUrls = String(process.env.TURN_URLS || process.env.VITE_TURN_URLS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const iceServers: Array<Record<string, unknown>> = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ];
    const turnConfigured = turnUrls.length > 0 && Boolean(process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL);
    if (turnConfigured) {
      iceServers.push({
        urls: turnUrls,
        username: process.env.TURN_USERNAME,
        credential: process.env.TURN_CREDENTIAL,
      });
    }
    return jsonResponse(
      {
        ok: true,
        iceServers,
        turnConfigured,
        transportMode: 'firestore_signaling_mesh',
        recommendedMaxMeshParticipants: 6,
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  const requireAuthUser = async () => {
    const bearer = parseBearerToken(request.headers.get('authorization'));
    if (!bearer) return { ok: false as const, status: 401, error: 'AUTHENTICATION_REQUIRED' };
    const verified = await tokenVerifier(bearer);
    if (!verified.ok) return { ok: false as const, status: 401, error: verified.reason };
    return { ok: true as const, user: verified.user };
  };

  const resolveSupa = () => {
    if (deps?.supabaseProvider) return { ok: true as const, provider: deps.supabaseProvider };
    return createSupabaseStorageProvider(activeEnv);
  };

  const resolveMetaRepo = () => {
    return resolveRuntimeStorageMetadataRepository({
      env: activeEnv,
      overrideRepo: deps?.storageMetaRepo,
    });
  };

  const authorizeStorageObjectAction = async (
    actorUid: string,
    rawKey: string,
    action: 'read' | 'download' | 'overwrite' | 'delete' | 'manage_acl',
    metaRepo: StorageMetadataRepository
  ) => {
    const safeKey = sanitizeStorageKey(rawKey);
    if (!safeKey) {
      return { allowed: false as const, status: 400, reason: 'INVALID_KEY', error: 'Khóa tệp không hợp lệ.' };
    }
    const record = await metaRepo.getObjectByKey(safeKey);
    if (record) {
      const membership = record.workspaceId
        ? await metaRepo.getWorkspaceMembership(record.workspaceId, actorUid)
        : null;
      const decision = evaluateStorageFileAccess({ actorUid, action, record, membership, objectKey: safeKey });
      if (!decision.allowed) {
        return {
          allowed: false as const,
          status: 403,
          reason: decision.reason,
          error:
            decision.reason === 'ACL_REVOKED'
              ? 'Quyền truy cập tệp này đã bị thu hồi.'
              : decision.reason === 'PRIVATE_WORKSPACE_FILE'
                ? 'Đây là tệp riêng tư trong workspace — bạn không có quyền truy cập.'
                : decision.reason === 'CROSS_TENANT_DENIED' || decision.reason === 'WORKSPACE_MEMBERSHIP_REQUIRED' || decision.reason === 'WORKSPACE_MEMBERSHIP_INACTIVE'
                  ? 'Bạn không còn quyền thành viên hợp lệ trong workspace của tệp này.'
                  : 'Bạn không có quyền thực hiện thao tác này trên tệp.',
        };
      }
      return { allowed: true as const, key: safeKey, record, membership, effectiveRole: decision.effectiveRole };
    }

    // No Firestore ACL record: strictly DENY workspace keys (fail-closed)
    if (safeKey.startsWith('workspaces/')) {
      return {
        allowed: false as const,
        status: 403,
        reason: 'FILE_RECORD_REQUIRED',
        error: 'Tệp workspace thiếu bản ghi phân quyền trên Firestore (từ chối truy cập mặc định).',
      };
    }

    // Legacy personal files under users/{uid}/... (migration compatibility only for owner download/delete)
    if ((action === 'read' || action === 'download' || action === 'delete') && isAuthorizedForStorageKey(actorUid, safeKey)) {
      return { allowed: true as const, key: safeKey, record: null, membership: null, effectiveRole: 'owner' as const };
    }

    return {
      allowed: false as const,
      status: 403,
      reason: 'OWNERSHIP_DENIED',
      error: 'Bạn không có quyền truy cập tệp của tài khoản khác.',
    };
  };

  if (route === 'storage/sign' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: 'Cần đăng nhập để ký liên kết tệp.' }, 401, origin);

    const readiness = getStorageReadiness(activeEnv);
    if (!readiness.durable || !readiness.configured) {
      if (!deps?.supabaseProvider) {
        return jsonResponse(
          {
            ok: false,
            code: 'CONFIG_REQUIRED',
            error: 'Chưa cấu hình kho lưu trữ bền vững nên không cấp URL ký tệp riêng tư.',
            missingEnvVars: readiness.missingEnvVars,
          },
          503,
          origin
        );
      }
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const key = String(body.key || '');
    const scope = body.scope === 'upload' || body.scope === 'share' ? body.scope : 'download';
    const metaRes = resolveMetaRepo();
    if (!metaRes.ok || !metaRes.repo) {
      return jsonResponse({ ok: false, code: 'DURABLE_STORAGE_METADATA_REQUIRED', error: metaRes.errorCode, noteVi: metaRes.noteVi }, 503, origin);
    }

    const authz = await authorizeStorageObjectAction(
      auth.user.uid,
      key,
      scope === 'upload' ? 'overwrite' : 'download',
      metaRes.repo
    );
    if (!authz.allowed) {
      emitSecurityAudit({
        action: 'storage.sign',
        actorUid: auth.user.uid,
        resource: key.slice(0, 120),
        outcome: 'deny',
        reason: authz.reason,
      });
      await metaRes.repo.appendAclAudit({
        auditId: `sa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        action: 'download_denied',
        actorUid: auth.user.uid,
        objectKey: key.slice(0, 180),
        outcome: 'deny',
        reason: authz.reason,
        createdAtMs: Date.now(),
      });
      return jsonResponse({ ok: false, code: 'FORBIDDEN', reason: authz.reason, error: authz.error }, authz.status, origin);
    }

    const ttlSec = Number(body.ttlSec) || 900;
    if ((readiness.provider === 'supabase' || deps?.supabaseProvider) && scope === 'download') {
      const supa = resolveSupa();
      if (!supa.ok) return jsonResponse({ ok: false, code: 'CONFIG_REQUIRED', error: supa.warning, missingEnvVars: supa.missingEnvVars }, 503, origin);
      const signed = await supa.provider.createSignedDownloadUrl(authz.key, Math.min(ttlSec, 900));
      if (!signed.ok) {
        recordStorageAudit({ action: 'download_url', actorUid: auth.user.uid, key: authz.key, outcome: 'error', reason: signed.error });
        return jsonResponse({ ok: false, code: 'STORAGE_ERROR', error: signed.error }, signed.httpStatus && signed.httpStatus >= 400 ? signed.httpStatus : 502, origin);
      }
      recordStorageAudit({ action: 'download_url', actorUid: auth.user.uid, key: authz.key, outcome: 'allow' });
      return jsonResponse({ ok: true, signedUrl: signed.signedUrl, expSec: signed.expSec, expiresInSec: signed.expiresInSec, scope, key: authz.key, provider: 'supabase' }, 200, origin);
    }
    const signed = createSignedStorageToken({ key: authz.key, actorUid: auth.user.uid, scope, ttlSec });
    if (!signed.ok) {
      return jsonResponse({ ok: false, code: signed.code, error: signed.message }, 503, origin);
    }
    return jsonResponse({ ok: true, token: signed.token, expSec: signed.expSec, scope, key: authz.key }, 200, origin);
  }

  // ---- V4.8.2 Hybrid Supabase Private Storage Routes (Firestore ACL + Durable Upload Intents, 0 extra Vercel functions) ----
  if (route === 'storage/upload-init' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const supa = resolveSupa();
    if (!supa.ok) {
      return jsonResponse(
        { ok: false, code: 'CONFIG_REQUIRED', error: supa.warning, missingEnvVars: supa.missingEnvVars },
        503,
        origin
      );
    }
    const metaRes = resolveMetaRepo();
    if (!metaRes.ok || !metaRes.repo) {
      return jsonResponse(
        { ok: false, code: 'DURABLE_STORAGE_METADATA_REQUIRED', error: metaRes.errorCode, noteVi: metaRes.noteVi },
        503,
        origin
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const fileName = String(body.fileName || '');
    const contentType = String(body.contentType || '');
    const sizeBytes = Number(body.sizeBytes);
    const requestedModule = String(body.module || 'vinadrive').trim().toLowerCase();
    const moduleId: StorageModuleId = ALLOWED_STORAGE_MODULES.has(requestedModule as StorageModuleId)
      ? (requestedModule as StorageModuleId)
      : 'vinadrive';
    const folder = typeof body.folder === 'string' ? sanitizeFolderSegment(body.folder) : undefined;
    const requestedWs = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : '';
    const requestedVisibility = normalizeVisibility(body.visibility);
    const minWorkspaceRole = normalizeMinWorkspaceRole(body.minWorkspaceRole);

    // Strictly verify live Firestore workspace membership — NEVER trust client workspaceId or demo directory!
    let verifiedWorkspaceId: string | undefined;
    let verifiedOrgId: string | undefined;
    if (requestedWs) {
      if (!/^[a-zA-Z0-9_-]{1,64}$/.test(requestedWs)) {
        return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'workspaceId không hợp lệ.' }, 400, origin);
      }
      const membership = await metaRes.repo.getWorkspaceMembership(requestedWs, auth.user.uid);
      if (!membership || membership.status !== 'active') {
        recordStorageAudit({ action: 'access_denied', actorUid: auth.user.uid, module: moduleId, outcome: 'deny', reason: 'UNVERIFIED_WORKSPACE' });
        emitSecurityAudit({ action: 'storage.upload_init', actorUid: auth.user.uid, resource: `ws:${requestedWs}`, outcome: 'deny', reason: 'WORKSPACE_NOT_AUTHORIZED' });
        return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'Bạn không có quyền thành viên hợp lệ trong workspace này.' }, 403, origin);
      }
      const canUploadRoles = new Set(['owner', 'admin', 'manager', 'editor']);
      if (!membership.isWorkspaceOwner && !canUploadRoles.has(membership.role)) {
        return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'Vai trò hiện tại không có quyền tải tệp vào workspace.' }, 403, origin);
      }
      verifiedWorkspaceId = requestedWs;
      verifiedOrgId = membership.orgId;
    }

    const spec = validateUploadFileSpec({
      fileName,
      contentType,
      sizeBytes,
      maxUploadBytes: supa.provider.maxUploadBytes,
    });
    if (!spec.ok) {
      recordStorageAudit({ action: 'upload_init', actorUid: auth.user.uid, module: moduleId, sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : undefined, outcome: 'deny', reason: spec.code });
      return jsonResponse({ ok: false, code: spec.code, error: spec.message }, spec.code === 'SIZE_EXCEEDED' ? 413 : 400, origin);
    }

    const objectKey = buildServerControlledObjectKey({
      actorUid: auth.user.uid,
      workspaceId: verifiedWorkspaceId,
      module: moduleId,
      safeFileName: spec.safeFileName,
      folder,
    });
    const nowMs = Date.now();
    const intentId = generateUploadIntentId();
    const intent: StorageUploadIntent = {
      intentId,
      objectKey,
      bucket: supa.provider.bucket,
      actorUid: auth.user.uid,
      workspaceId: verifiedWorkspaceId,
      orgId: verifiedOrgId,
      module: moduleId,
      safeFileName: spec.safeFileName,
      declaredContentType: spec.contentType,
      declaredSizeBytes: sizeBytes,
      maxAllowedBytes: supa.provider.maxUploadBytes,
      visibility: verifiedWorkspaceId ? requestedVisibility : (requestedVisibility === 'shared_acl' ? 'shared_acl' : 'private'),
      ...(verifiedWorkspaceId ? { minWorkspaceRole } : {}),
      status: 'pending',
      createdAtMs: nowMs,
      expiresAtMs: nowMs + UPLOAD_INTENT_TTL_MS,
    };

    try {
      await metaRes.repo.createUploadIntent(intent);
    } catch {
      return jsonResponse({ ok: false, code: 'INTENT_PERSIST_FAILED', error: 'Không thể khởi tạo phiên tải lên bền vững.' }, 502, origin);
    }

    const signed = await supa.provider.createSignedUploadUrl(objectKey, { upsert: false });
    if (!signed.ok) {
      await metaRes.repo.updateUploadIntentStatus(intentId, 'rejected', { rejectReason: 'SIGNED_URL_FAILED' }).catch(() => {});
      recordStorageAudit({ action: 'upload_init', actorUid: auth.user.uid, module: moduleId, key: objectKey, outcome: 'error', reason: signed.error });
      return jsonResponse({ ok: false, code: 'STORAGE_ERROR', error: signed.error }, 502, origin);
    }

    await metaRes.repo.appendAclAudit({
      auditId: `sa_${nowMs}_${Math.random().toString(36).slice(2, 8)}`,
      action: 'upload_intent_created',
      actorUid: auth.user.uid,
      objectKey,
      intentId,
      workspaceId: verifiedWorkspaceId,
      outcome: 'allow',
      reason: 'INTENT_ISSUED',
      createdAtMs: nowMs,
    });
    recordStorageAudit({ action: 'upload_init', actorUid: auth.user.uid, module: moduleId, key: objectKey, sizeBytes, outcome: 'allow' });
    return jsonResponse(
      {
        ok: true,
        intentId,
        expiresAtMs: intent.expiresAtMs,
        provider: 'supabase',
        bucket: supa.provider.bucket,
        key: objectKey,
        signedUrl: signed.signedUrl,
        token: signed.token,
        contentType: spec.contentType,
        safeFileName: spec.safeFileName,
        visibility: intent.visibility,
        maxUploadBytes: supa.provider.maxUploadBytes,
      },
      200,
      origin
    );
  }

  if (route === 'storage/upload-complete' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const supa = resolveSupa();
    if (!supa.ok) {
      return jsonResponse({ ok: false, code: 'CONFIG_REQUIRED', error: supa.warning, missingEnvVars: supa.missingEnvVars }, 503, origin);
    }
    const metaRes = resolveMetaRepo();
    if (!metaRes.ok || !metaRes.repo) {
      return jsonResponse({ ok: false, code: 'DURABLE_STORAGE_METADATA_REQUIRED', error: metaRes.errorCode, noteVi: metaRes.noteVi }, 503, origin);
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const intentId = String(body.intentId || '').trim();
    const bodyKey = body.key ? String(body.key).trim() : '';
    if (!intentId) {
      recordStorageAudit({ action: 'upload_complete', actorUid: auth.user.uid, key: bodyKey, outcome: 'deny', reason: 'INTENT_REQUIRED' });
      return jsonResponse({ ok: false, code: 'INTENT_REQUIRED', error: 'Thiếu intentId xác nhận phiên tải lên bền vững.' }, 400, origin);
    }

    const intent = await metaRes.repo.getUploadIntent(intentId);
    if (!intent) {
      return jsonResponse({ ok: false, code: 'INTENT_NOT_FOUND', error: 'Không tìm thấy phiên tải lên hợp lệ.' }, 404, origin);
    }

    // Strict uploader binding — even workspace owner/admin cannot finalize another member's upload intent!
    if (intent.actorUid !== auth.user.uid) {
      recordStorageAudit({ action: 'access_denied', actorUid: auth.user.uid, key: intent.objectKey, outcome: 'deny', reason: 'INTENT_ACTOR_MISMATCH' });
      await metaRes.repo.appendAclAudit({
        auditId: `sa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        action: 'upload_rejected',
        actorUid: auth.user.uid,
        objectKey: intent.objectKey,
        intentId,
        outcome: 'deny',
        reason: 'INTENT_ACTOR_MISMATCH',
        createdAtMs: Date.now(),
      });
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'Chỉ đúng người khởi tạo tải lên mới được xác nhận hoàn tất.' }, 403, origin);
    }

    if (bodyKey && bodyKey !== intent.objectKey) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'Khóa tệp không khớp với upload intent đã cấp.' }, 403, origin);
    }

    // Anti-replay: consumed or rejected intents cannot be reused
    if (intent.status !== 'pending') {
      await metaRes.repo.appendAclAudit({
        auditId: `sa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        action: 'upload_replay_blocked',
        actorUid: auth.user.uid,
        objectKey: intent.objectKey,
        intentId,
        outcome: 'deny',
        reason: `STATUS_${intent.status.toUpperCase()}`,
        createdAtMs: Date.now(),
      });
      return jsonResponse({ ok: false, code: 'INTENT_ALREADY_CONSUMED', error: 'Phiên tải lên này đã được sử dụng hoặc đã đóng.' }, 409, origin);
    }

    // Expiry guard + safe orphan cleanup
    if (Date.now() > intent.expiresAtMs) {
      await supa.provider.deleteObjects([intent.objectKey]).catch(() => {});
      await metaRes.repo.updateUploadIntentStatus(intentId, 'expired', { rejectReason: 'INTENT_EXPIRED' }).catch(() => {});
      return jsonResponse({ ok: false, code: 'INTENT_EXPIRED', error: 'Phiên tải lên đã hết hạn; vui lòng tải lại tệp.' }, 410, origin);
    }

    // Verify live workspace membership wasn't revoked mid-upload
    if (intent.workspaceId) {
      const member = await metaRes.repo.getWorkspaceMembership(intent.workspaceId, auth.user.uid);
      if (!member || member.status !== 'active') {
        await supa.provider.deleteObjects([intent.objectKey]).catch(() => {});
        await metaRes.repo.updateUploadIntentStatus(intentId, 'rejected', { rejectReason: 'WORKSPACE_MEMBERSHIP_REVOKED' }).catch(() => {});
        return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'Quyền workspace đã bị thu hồi trong lúc tải lên.' }, 403, origin);
      }
    }

    const infoRes = await supa.provider.getObjectInfo(intent.objectKey);
    if (!infoRes.ok) {
      recordStorageAudit({ action: 'upload_complete', actorUid: auth.user.uid, key: intent.objectKey, outcome: 'error', reason: infoRes.error });
      return jsonResponse({ ok: false, code: 'STORAGE_ERROR', error: infoRes.error }, 502, origin);
    }
    if (!infoRes.info.exists) {
      recordStorageAudit({ action: 'upload_complete', actorUid: auth.user.uid, key: intent.objectKey, outcome: 'deny', reason: 'OBJECT_NOT_FOUND' });
      return jsonResponse({ ok: false, code: 'OBJECT_NOT_FOUND', error: 'Tệp chưa tồn tại trên kho lưu trữ riêng tư.' }, 404, origin);
    }

    const effectiveCap = Math.min(intent.maxAllowedBytes, supa.provider.maxUploadBytes);
    if (infoRes.info.sizeBytes <= 0 || infoRes.info.sizeBytes > effectiveCap) {
      await supa.provider.deleteObjects([intent.objectKey]).catch(() => {});
      await metaRes.repo.updateUploadIntentStatus(intentId, 'rejected', { rejectReason: 'SIZE_EXCEEDED_AFTER_UPLOAD' }).catch(() => {});
      recordStorageAudit({ action: 'upload_complete', actorUid: auth.user.uid, key: intent.objectKey, sizeBytes: infoRes.info.sizeBytes, outcome: 'deny', reason: 'SIZE_EXCEEDED_AFTER_UPLOAD' });
      return jsonResponse({ ok: false, code: 'SIZE_EXCEEDED', error: 'Tệp vượt giới hạn dung lượng cho phép (10 MB) và đã bị xóa an toàn.' }, 413, origin);
    }

    const mimeCheck = verifyUploadedMimeCompatibility({
      declaredContentType: intent.declaredContentType,
      actualContentType: infoRes.info.contentType,
      safeFileName: intent.safeFileName,
    });
    if (!mimeCheck.ok) {
      await supa.provider.deleteObjects([intent.objectKey]).catch(() => {});
      await metaRes.repo.updateUploadIntentStatus(intentId, 'rejected', { rejectReason: mimeCheck.reason }).catch(() => {});
      recordStorageAudit({ action: 'upload_complete', actorUid: auth.user.uid, key: intent.objectKey, outcome: 'deny', reason: mimeCheck.reason });
      return jsonResponse({ ok: false, code: 'MIME_MISMATCH', error: 'Loại tệp thực tế không hợp lệ hoặc không khớp khai báo; tệp đã bị xóa an toàn.' }, 400, origin);
    }

    const nowMs = Date.now();
    const fileId = storageObjectDocId(intent.objectKey);
    const objectRecord: StorageObjectAclRecord = {
      fileId,
      objectKey: intent.objectKey,
      bucket: supa.provider.bucket,
      provider: 'supabase',
      ownerUid: auth.user.uid,
      workspaceId: intent.workspaceId,
      orgId: intent.orgId,
      module: intent.module,
      fileName: intent.safeFileName,
      contentType: mimeCheck.resolvedContentType,
      sizeBytes: infoRes.info.sizeBytes,
      etag: infoRes.info.etag,
      sha256: typeof body.sha256 === 'string' ? body.sha256.slice(0, 128) : undefined,
      visibility: intent.visibility,
      ...(intent.workspaceId ? { minWorkspaceRole: intent.minWorkspaceRole || 'viewer' } : {}),
      acl: [],
      status: 'active',
      version: 1,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    const commitRes = await metaRes.repo.consumeUploadIntentAndCreateObject({
      intent: {
        ...intent,
        actualSizeBytes: infoRes.info.sizeBytes,
        actualContentType: mimeCheck.resolvedContentType,
        etag: infoRes.info.etag,
        sha256: objectRecord.sha256,
        completedAtMs: nowMs,
      },
      objectRecord,
    });
    if (!commitRes.ok) {
      return jsonResponse(
        { ok: false, code: 'INTENT_ALREADY_CONSUMED', error: 'Phiên tải lên đã được xác nhận trước đó (chống replay).' },
        409,
        origin
      );
    }

    await metaRes.repo.appendAclAudit({
      auditId: `sa_${nowMs}_${Math.random().toString(36).slice(2, 8)}`,
      action: 'upload_completed',
      actorUid: auth.user.uid,
      objectKey: intent.objectKey,
      fileId,
      intentId,
      workspaceId: intent.workspaceId,
      outcome: 'allow',
      reason: 'VERIFIED_AND_RECORDED',
      createdAtMs: nowMs,
    });
    recordStorageAudit({ action: 'upload_complete', actorUid: auth.user.uid, key: intent.objectKey, sizeBytes: infoRes.info.sizeBytes, outcome: 'allow' });
    return jsonResponse(
      {
        ok: true,
        provider: 'supabase',
        durable: true,
        fileId,
        bucket: supa.provider.bucket,
        key: infoRes.info.key,
        sizeBytes: infoRes.info.sizeBytes,
        contentType: mimeCheck.resolvedContentType,
        etag: infoRes.info.etag,
        visibility: objectRecord.visibility,
        lastModified: infoRes.info.lastModified,
        downloadEndpoint: '/api/storage/download-url',
      },
      200,
      origin
    );
  }

  if (route === 'storage/download-url' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const supa = resolveSupa();
    if (!supa.ok) {
      return jsonResponse({ ok: false, code: 'CONFIG_REQUIRED', error: supa.warning, missingEnvVars: supa.missingEnvVars }, 503, origin);
    }
    const metaRes = resolveMetaRepo();
    if (!metaRes.ok || !metaRes.repo) {
      return jsonResponse({ ok: false, code: 'DURABLE_STORAGE_METADATA_REQUIRED', error: metaRes.errorCode, noteVi: metaRes.noteVi }, 503, origin);
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const key = String(body.key || '');
    const authz = await authorizeStorageObjectAction(auth.user.uid, key, 'download', metaRes.repo);
    if (!authz.allowed) {
      recordStorageAudit({ action: 'access_denied', actorUid: auth.user.uid, key, outcome: 'deny', reason: authz.reason });
      emitSecurityAudit({ action: 'storage.download_url', actorUid: auth.user.uid, resource: key.slice(0, 120), outcome: 'deny', reason: authz.reason });
      await metaRes.repo.appendAclAudit({
        auditId: `sa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        action: 'download_denied',
        actorUid: auth.user.uid,
        objectKey: key.slice(0, 180),
        outcome: 'deny',
        reason: authz.reason,
        createdAtMs: Date.now(),
      });
      return jsonResponse({ ok: false, code: 'FORBIDDEN', reason: authz.reason, error: authz.error }, authz.status, origin);
    }
    const ttlSec = Number(body.ttlSec) || DEFAULT_SIGNED_DOWNLOAD_TTL_SEC;
    const downloadFileName = typeof body.fileName === 'string' ? body.fileName : authz.record?.fileName;
    const signed = await supa.provider.createSignedDownloadUrl(authz.key, ttlSec, downloadFileName);
    if (!signed.ok) {
      recordStorageAudit({ action: 'download_url', actorUid: auth.user.uid, key: authz.key, outcome: 'error', reason: signed.error });
      return jsonResponse({ ok: false, code: 'STORAGE_ERROR', error: signed.error }, signed.httpStatus === 404 ? 404 : 502, origin);
    }
    recordStorageAudit({ action: 'download_url', actorUid: auth.user.uid, key: authz.key, outcome: 'allow' });
    return jsonResponse(
      {
        ok: true,
        provider: 'supabase',
        key: authz.key,
        signedUrl: signed.signedUrl,
        expiresInSec: signed.expiresInSec,
        expSec: signed.expSec,
      },
      200,
      origin
    );
  }

  if (route === 'storage/delete' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const supa = resolveSupa();
    if (!supa.ok) {
      return jsonResponse({ ok: false, code: 'CONFIG_REQUIRED', error: supa.warning, missingEnvVars: supa.missingEnvVars }, 503, origin);
    }
    const metaRes = resolveMetaRepo();
    if (!metaRes.ok || !metaRes.repo) {
      return jsonResponse({ ok: false, code: 'DURABLE_STORAGE_METADATA_REQUIRED', error: metaRes.errorCode, noteVi: metaRes.noteVi }, 503, origin);
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const rawKeys = Array.isArray(body.keys) ? body.keys : body.key ? [body.key] : [];
    const keys = rawKeys.map((k) => String(k || '')).filter(Boolean).slice(0, 20);
    if (keys.length === 0) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Chưa cung cấp khóa tệp cần xóa.' }, 400, origin);
    }
    const authorizedRecords: Array<StorageObjectAclRecord | null> = [];
    const safeKeys: string[] = [];
    for (const k of keys) {
      const authz = await authorizeStorageObjectAction(auth.user.uid, k, 'delete', metaRes.repo);
      if (!authz.allowed) {
        recordStorageAudit({ action: 'access_denied', actorUid: auth.user.uid, key: k, outcome: 'deny', reason: authz.reason });
        await metaRes.repo.appendAclAudit({
          auditId: `sa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          action: 'delete_denied',
          actorUid: auth.user.uid,
          objectKey: k.slice(0, 180),
          outcome: 'deny',
          reason: authz.reason,
          createdAtMs: Date.now(),
        });
        return jsonResponse({ ok: false, code: 'FORBIDDEN', reason: authz.reason, error: authz.error }, authz.status, origin);
      }
      safeKeys.push(authz.key);
      authorizedRecords.push(authz.record);
    }
    const del = await supa.provider.deleteObjects(safeKeys);
    if (!del.ok) {
      recordStorageAudit({ action: 'delete', actorUid: auth.user.uid, key: safeKeys[0], outcome: 'error', reason: del.error });
      return jsonResponse({ ok: false, code: 'STORAGE_ERROR', error: del.error }, 502, origin);
    }
    const nowMs = Date.now();
    for (const rec of authorizedRecords) {
      if (rec) {
        await metaRes.repo.upsertObject({ ...rec, status: 'deleted', deletedAtMs: nowMs, updatedAtMs: nowMs });
      }
    }
    await metaRes.repo.appendAclAudit({
      auditId: `sa_${nowMs}_${Math.random().toString(36).slice(2, 8)}`,
      action: 'delete_allowed',
      actorUid: auth.user.uid,
      objectKey: safeKeys[0],
      outcome: 'allow',
      reason: `deleted:${del.deletedCount}`,
      createdAtMs: nowMs,
    });
    recordStorageAudit({ action: 'delete', actorUid: auth.user.uid, key: safeKeys[0], outcome: 'allow', reason: `deleted:${del.deletedCount}` });
    return jsonResponse({ ok: true, deletedCount: del.deletedCount }, 200, origin);
  }

  if (route === 'storage/acl' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const metaRes = resolveMetaRepo();
    if (!metaRes.ok || !metaRes.repo) {
      return jsonResponse({ ok: false, code: 'DURABLE_STORAGE_METADATA_REQUIRED', error: metaRes.errorCode, noteVi: metaRes.noteVi }, 503, origin);
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const key = String(body.key || '');
    const authz = await authorizeStorageObjectAction(auth.user.uid, key, 'manage_acl', metaRes.repo);
    if (!authz.allowed || !authz.record) {
      await metaRes.repo.appendAclAudit({
        auditId: `sa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        action: 'acl_denied',
        actorUid: auth.user.uid,
        objectKey: key.slice(0, 180),
        outcome: 'deny',
        reason: authz.allowed ? 'FILE_RECORD_REQUIRED' : authz.reason,
        createdAtMs: Date.now(),
      });
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: authz.allowed ? 'Chưa có bản ghi phân quyền tệp.' : authz.error }, 403, origin);
    }

    const nowMs = Date.now();
    let nextAcl: StorageAclGrant[] = [...(authz.record.acl || [])];
    const targetUid = typeof body.targetUid === 'string' ? body.targetUid.trim() : '';
    const aclAction = body.action === 'revoke' ? 'revoke' : body.action === 'grant' ? 'grant' : undefined;

    if (aclAction && targetUid) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(targetUid)) {
        return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'targetUid không hợp lệ.' }, 400, origin);
      }
      if (targetUid === authz.record.ownerUid) {
        return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Không thể thu hồi quyền của chủ sở hữu tệp.' }, 400, origin);
      }
      if (aclAction === 'revoke') {
        nextAcl = nextAcl.map((g) => (g.uid === targetUid ? { ...g, revokedAtMs: nowMs } : g));
      } else {
        const role: FileAclRole =
          body.role === 'editor' || body.role === 'manager' ? body.role : 'viewer';
        const idx = nextAcl.findIndex((g) => g.uid === targetUid);
        const newGrant: StorageAclGrant = {
          uid: targetUid,
          role,
          grantedBy: auth.user.uid,
          grantedAtMs: nowMs,
          revokedAtMs: null,
        };
        if (idx >= 0) nextAcl[idx] = newGrant;
        else {
          if (nextAcl.length >= MAX_ACL_GRANTS_PER_FILE) {
            return jsonResponse({ ok: false, code: 'LIMIT_EXCEEDED', error: `Tối đa ${MAX_ACL_GRANTS_PER_FILE} người dùng ACL mỗi tệp.` }, 400, origin);
          }
          nextAcl.push(newGrant);
        }
      }
    }

    const nextVisibility = body.visibility ? normalizeVisibility(body.visibility) : authz.record.visibility;
    const nextMinRole = body.minWorkspaceRole ? normalizeMinWorkspaceRole(body.minWorkspaceRole) : authz.record.minWorkspaceRole;
    const updated: StorageObjectAclRecord = {
      ...authz.record,
      visibility: nextVisibility,
      ...(authz.record.workspaceId ? { minWorkspaceRole: nextMinRole } : {}),
      acl: nextAcl,
      updatedAtMs: nowMs,
      version: (authz.record.version || 1) + 1,
    };
    await metaRes.repo.upsertObject(updated);
    await metaRes.repo.appendAclAudit({
      auditId: `sa_${nowMs}_${Math.random().toString(36).slice(2, 8)}`,
      action: 'acl_updated',
      actorUid: auth.user.uid,
      objectKey: updated.objectKey,
      fileId: updated.fileId,
      workspaceId: updated.workspaceId,
      outcome: 'allow',
      reason: aclAction ? `${aclAction}:${targetUid}` : `visibility:${nextVisibility}`,
      createdAtMs: nowMs,
    });
    return jsonResponse({ ok: true, fileId: updated.fileId, key: updated.objectKey, visibility: updated.visibility, acl: updated.acl }, 200, origin);
  }

  if (route === 'storage/cleanup-orphans' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    if (!isAuthorizedOwnerAdmin(auth.user, activeEnv)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'OWNER_ADMIN_REQUIRED' }, 403, origin);
    }
    const supa = resolveSupa();
    if (!supa.ok) return jsonResponse({ ok: false, code: 'CONFIG_REQUIRED', error: supa.warning }, 503, origin);
    const metaRes = resolveMetaRepo();
    if (!metaRes.ok || !metaRes.repo) {
      return jsonResponse({ ok: false, code: 'DURABLE_STORAGE_METADATA_REQUIRED', error: metaRes.errorCode }, 503, origin);
    }
    const expired = await metaRes.repo.listExpiredPendingIntents(Date.now(), 50);
    let cleaned = 0;
    for (const intent of expired) {
      const info = await supa.provider.getObjectInfo(intent.objectKey);
      if (info.ok && info.info.exists) {
        await supa.provider.deleteObjects([intent.objectKey]).catch(() => {});
        cleaned += 1;
      }
      await metaRes.repo.updateUploadIntentStatus(intent.intentId, 'orphaned_cleaned', { rejectReason: 'EXPIRED_ORPHAN_CLEANUP' });
      await metaRes.repo.appendAclAudit({
        auditId: `sa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        action: 'orphan_cleaned',
        actorUid: auth.user.uid,
        objectKey: intent.objectKey,
        intentId: intent.intentId,
        outcome: 'allow',
        reason: info.ok && info.info.exists ? 'OBJECT_DELETED' : 'NO_OBJECT',
        createdAtMs: Date.now(),
      });
    }
    return jsonResponse({ ok: true, scannedExpired: expired.length, deletedOrphanObjects: cleaned }, 200, origin);
  }

  if (route === 'storage/list' && request.method === 'GET') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const metaRes = resolveMetaRepo();
    if (!metaRes.ok || !metaRes.repo) {
      return jsonResponse({ ok: false, code: 'DURABLE_STORAGE_METADATA_REQUIRED', error: metaRes.errorCode, noteVi: metaRes.noteVi }, 503, origin);
    }
    const url = new URL(request.url);
    const workspaceId = String(url.searchParams.get('workspaceId') || '').trim();
    const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit')) || 100));

    if (workspaceId) {
      const membership = await metaRes.repo.getWorkspaceMembership(workspaceId, auth.user.uid);
      if (!membership || membership.status !== 'active') {
        return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'Bạn không có quyền truy cập danh sách tệp của workspace này.' }, 403, origin);
      }
      const candidates = await metaRes.repo.listObjectsForWorkspace(workspaceId, limit);
      const visible = candidates.filter((rec) =>
        evaluateStorageFileAccess({ actorUid: auth.user.uid, action: 'read', record: rec, membership }).allowed
      );
      return jsonResponse(
        {
          ok: true,
          provider: 'supabase',
          scope: 'workspace',
          workspaceId,
          entries: visible.map((r) => ({
            fileId: r.fileId,
            key: r.objectKey,
            name: r.fileName,
            ownerUid: r.ownerUid,
            module: r.module,
            sizeBytes: r.sizeBytes,
            contentType: r.contentType,
            visibility: r.visibility,
            updatedAtMs: r.updatedAtMs,
          })),
        },
        200,
        origin,
        'GET, OPTIONS'
      );
    }

    const owned = await metaRes.repo.listObjectsForOwner(auth.user.uid, limit);
    return jsonResponse(
      {
        ok: true,
        provider: 'supabase',
        scope: 'personal',
        entries: owned.map((r) => ({
          fileId: r.fileId,
          key: r.objectKey,
          name: r.fileName,
          ownerUid: r.ownerUid,
          module: r.module,
          sizeBytes: r.sizeBytes,
          contentType: r.contentType,
          visibility: r.visibility,
          updatedAtMs: r.updatedAtMs,
        })),
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'storage/probe' && request.method === 'GET') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    if (!isAuthorizedOwnerAdmin(auth.user, activeEnv)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'OWNER_ADMIN_REQUIRED' }, 403, origin);
    }
    const readiness = getStorageReadiness(activeEnv);
    if (readiness.provider !== 'supabase' && !deps?.supabaseProvider) {
      return jsonResponse(
        {
          ok: false,
          provider: readiness.provider,
          configured: readiness.configured,
          durable: readiness.durable,
          missingEnvVars: readiness.missingEnvVars,
          error: readiness.warning || 'Supabase Storage chưa được cấu hình đầy đủ.',
          recentAudits: getRecentStorageAudits(20),
          checkedAt: new Date().toISOString(),
        },
        readiness.configured ? 200 : 503,
        origin,
        'GET, OPTIONS'
      );
    }
    const supa = resolveSupa();
    if (!supa.ok) {
      return jsonResponse({ ok: false, provider: 'unconfigured', configured: false, durable: false, missingEnvVars: supa.missingEnvVars, error: supa.warning }, 503, origin, 'GET, OPTIONS');
    }
    const probe = await supa.provider.probeBucket();
    const usage = probe.ok ? await supa.provider.measureUsage('') : { measured: false, fileCount: 0, totalBytes: 0, truncated: false };
    const quotaBytes = readiness.defaultUserQuotaBytes;
    const alert = usage.measured ? evaluateQuotaAlertLevel(usage.totalBytes, quotaBytes) : null;
    recordStorageAudit({ action: 'probe', actorUid: auth.user.uid, outcome: probe.ok ? 'allow' : 'error', reason: probe.error || `latency:${probe.latencyMs}ms` });
    return jsonResponse(
      {
        ok: probe.ok && probe.isPrivate !== false,
        provider: 'supabase',
        bucket: supa.provider.bucket,
        durable: probe.ok,
        maxUploadBytes: supa.provider.maxUploadBytes,
        defaultQuotaBytes: quotaBytes,
        probe,
        usage,
        quotaAlert: alert,
        recentAudits: getRecentStorageAudits(25),
        checkedAt: new Date().toISOString(),
      },
      probe.ok ? 200 : 502,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'social/upload-media' && request.method === 'POST') {
    const token = parseBearerToken(request.headers.get('authorization'));
    let actorUid = 'anonymous';
    if (token) {
      const verified = await verifyFirebaseIdToken(token);
      if (!verified.ok) {
        return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: `Token không hợp lệ: ${verified.reason}` }, 401, origin);
      }
      actorUid = verified.user.uid;
    } else if (process.env.NODE_ENV === 'production' && process.env.REQUIRE_AUTH_FOR_UPLOAD !== 'false') {
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: 'Vui lòng đăng nhập để tải lên media.' }, 401, origin);
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const dataUrl = String(body.dataUrl || '');
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Định dạng dataUrl không hợp lệ.' }, 400, origin);
    const contentType = match[1].toLowerCase();
    const ext = ALLOWED_MEDIA_MIME_EXT[contentType];
    if (!ext) return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Loại tệp không được hỗ trợ.' }, 400, origin);
    const buffer = Buffer.from(match[2], 'base64');
    const fileKey = `vinabook/media/${actorUid}/${Date.now()}.${ext}`;
    const result = await putObjectViaAdapter({
      key: fileKey,
      buffer,
      contentType,
      ownerId: actorUid,
      visibility: 'public',
      expectedSha256: typeof body.sha256 === 'string' ? body.sha256 : undefined,
    });
    if (!result.ok) {
      const status = result.code === 'CONFIG_REQUIRED' ? 503 : result.code === 'QUOTA_EXCEEDED' ? 429 : 400;
      return jsonResponse(
        { ok: false, code: result.code, error: result.message, missingEnvVars: result.missingEnvVars },
        status,
        origin
      );
    }
    return jsonResponse(
      {
        ok: true,
        url: result.metadata.url,
        key: result.metadata.key,
        sha256: result.metadata.sha256,
        size: result.metadata.sizeBytes,
        storageProvider: result.metadata.provider,
        durable: result.metadata.durable,
      },
      200,
      origin
    );
  }

  if (route === 'webhooks/nexo-erp' && request.method === 'POST') {
    const rawBody = await request.text();
    const secret = String(process.env.NEXO_ERP_WEBHOOK_SECRET || '');
    const check = verifyNexoWebhookSignature({
      rawBody,
      timestampHeader: request.headers.get('x-nexo-timestamp'),
      signatureHeader: request.headers.get('x-nexo-signature'),
      secret,
    });
    if (!check.ok) {
      const status = check.reason === 'MISSING_SECRET' ? 503 : 401;
      emitSecurityAudit({
        action: 'erp.webhook',
        actorUid: 'nexo_erp',
        resource: 'webhooks/nexo-erp',
        outcome: 'deny',
        reason: check.reason,
      });
      return jsonResponse({ ok: false, code: status === 503 ? 'CONFIG_REQUIRED' : 'UNAUTHORIZED', error: check.reason }, status, origin);
    }
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Invalid JSON payload' }, 400, origin);
    }
    const eventId = String(parsed.eventId || '');
    const eventType = String(parsed.eventType || 'org.synced') as ErpEventType;
    const tenantId = String(parsed.tenantId || '');
    if (!eventId || !tenantId) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Missing eventId or tenantId' }, 400, origin);
    }
    const queued = enqueueIdempotentErpEvent({
      eventId,
      eventType,
      tenantId,
      occurredAt: Number(parsed.occurredAt) || Date.now(),
      payload: (parsed.payload as Record<string, unknown>) || {},
    });
    return jsonResponse({ ok: true, accepted: queued.accepted, status: queued.entry.status, eventId }, 200, origin);
  }

  // ---- V4.5.1 Owner-Protected Email, Payment & Diagnostics Routes (0 extra serverless files) ----
  if (route === 'email/test' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) {
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    }
    if (!isAuthorizedOwnerAdmin(auth.user)) {
      emitSecurityAudit({
        action: 'email.test',
        actorUid: auth.user.uid,
        resource: 'email/test',
        outcome: 'deny',
        reason: 'OWNER_ADMIN_REQUIRED',
      });
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'OWNER_ADMIN_REQUIRED' }, 403, origin);
    }
    let body: Record<string, unknown> = {};
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    const targetEmail = String(body.to || auth.user.email || '').trim();
    const result = await sendTransactionalEmailSafely({
      to: targetEmail,
      templateId: 'verify_email',
      vars: {
        displayName: auth.user.name || 'Quản trị viên VinaOffice AI',
        actionUrl: 'https://www.vinaoffice.asia/',
      },
      idempotencyKey: `owner-test:${auth.user.uid}:${Date.now()}`,
      isOwnerConnectionTest: true,
    });
    emitSecurityAudit({
      action: 'email.test',
      actorUid: auth.user.uid,
      resource: 'email/test',
      outcome: result.sent ? 'allow' : 'error',
      reason: result.code,
    });
    return jsonResponse(
      {
        ok: result.sent,
        ...result,
      },
      result.sent ? 200 : result.code === 'VALIDATION_ERROR' ? 400 : 503,
      origin
    );
  }

  if (route === 'payments/checkout' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) {
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    }
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'INVALID_JSON' }, 400, origin);
    }
    const planId = String(body.planId || '').trim() as SubscriptionPlanId;
    const billingCycle = (String(body.billingCycle || 'monthly').trim() === 'annual' ? 'annual' : 'monthly') as BillingCycle;
    const idempotencyKey = String(body.idempotencyKey || request.headers.get('idempotency-key') || '').trim();
    if (!planId || !idempotencyKey) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'MISSING_PLAN_OR_IDEMPOTENCY_KEY' }, 400, origin);
    }
    const repoResolution = resolveRuntimePaymentStore();
    if (!repoResolution.ok || !repoResolution.store) {
      return jsonResponse(
        { ok: false, code: 'DURABLE_REPOSITORY_REQUIRED', error: repoResolution.errorCode, noteVi: repoResolution.noteVi },
        503,
        origin
      );
    }
    const requestedOrgId = typeof body.orgId === 'string' && body.orgId.trim() ? body.orgId.trim() : undefined;
    const authorizedOrgIds = await resolveAuthorizedOrgIdsForUser(auth.user.uid, defaultDemoOrgDirectory);
    if (requestedOrgId) {
      const orgAuth = await authorizeOrgBillingAction({
        orgId: requestedOrgId,
        actorUid: auth.user.uid,
        action: 'org_checkout',
        directory: defaultDemoOrgDirectory,
      });
      if (!orgAuth.allowed) {
        return jsonResponse({ ok: false, code: 'UNAUTHORIZED_ORG', error: orgAuth.reason }, 403, origin);
      }
    }
    const created = await createPayosCheckoutOrder({
      ownerUid: auth.user.uid,
      orgId: requestedOrgId,
      authorizedOrgIds,
      planId,
      billingCycle,
      extraSeats: typeof body.extraSeats === 'number' ? body.extraSeats : 0,
      idempotencyKey,
      returnUrl: typeof body.returnUrl === 'string' ? body.returnUrl : undefined,
      cancelUrl: typeof body.cancelUrl === 'string' ? body.cancelUrl : undefined,
      store: repoResolution.store,
    });
    const status = created.ok
      ? 200
      : created.code === 'CONFIG_REQUIRED' ||
          created.code === 'INTEGRATION_NOT_VERIFIED' ||
          created.code === 'DURABLE_REPOSITORY_REQUIRED' ||
          created.code === 'OWNER_APPROVAL_REQUIRED' ||
          created.code === 'CHECKOUT_LIVE_DISABLED'
        ? 503
        : created.code === 'RECONCILIATION_REQUIRED'
          ? 409
          : created.code === 'DISALLOWED_REDIRECT_URL' ||
              created.code === 'INVALID_PLAN' ||
              created.code === 'INVALID_IDEMPOTENCY_KEY_FORMAT' ||
              created.code === 'ZERO_AMOUNT_NO_CHECKOUT'
            ? 400
            : created.code === 'UNAUTHORIZED_ORG'
              ? 403
              : 502;
    return jsonResponse(created, status, origin);
  }

  if (route === 'payments/orders' && request.method === 'GET') {
    const auth = await requireAuthUser();
    if (!auth.ok) {
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    }
    const repoResolution = resolveRuntimePaymentStore();
    if (!repoResolution.ok || !repoResolution.store) {
      return jsonResponse({ ok: false, code: 'DURABLE_REPOSITORY_REQUIRED', error: repoResolution.errorCode, noteVi: repoResolution.noteVi }, 503, origin);
    }
    return jsonResponse(
      {
        ok: true,
        orders: await repoResolution.store.listOrdersForUser(auth.user.uid),
        entitlement: await repoResolution.store.getEntitlementForUser(auth.user.uid),
        subscriptionHistory: await repoResolution.store.listSubscriptionHistory(auth.user.uid),
        retentionPolicy: DATA_RETENTION_POLICY,
        persistence: repoResolution.store.readiness(),
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'payments/orders/cancel' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) {
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    }
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'INVALID_JSON' }, 400, origin);
    }
    const orderId = String(body.orderId || '').trim();
    if (!orderId) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'MISSING_ORDER_ID' }, 400, origin);
    }
    const repoResolution = resolveRuntimePaymentStore();
    if (!repoResolution.ok || !repoResolution.store) {
      return jsonResponse({ ok: false, code: 'DURABLE_REPOSITORY_REQUIRED', error: repoResolution.errorCode, noteVi: repoResolution.noteVi }, 503, origin);
    }
    const reqCancel = await repoResolution.store.requestCancelByOwner(
      orderId,
      auth.user.uid,
      typeof body.reason === 'string' ? body.reason : 'USER_CANCELED',
    );
    if (!reqCancel.ok) {
      const status = reqCancel.error === 'FORBIDDEN' ? 403 : reqCancel.error === 'ORDER_NOT_FOUND' ? 404 : 409;
      return jsonResponse({ ok: false, error: reqCancel.error }, status, origin);
    }
    if (getPaymentGatewayReadiness().configured && reqCancel.order.provider === 'payos') {
      const providerRes = await cancelPayosPaymentLink({ orderCode: reqCancel.order.orderCode });
      if (providerRes.ok) {
        const confirmed = await repoResolution.store.confirmProviderCancellation(reqCancel.order.orderId);
        return jsonResponse(
          { ok: true, providerConfirmed: confirmed.ok, order: confirmed.ok ? confirmed.order : reqCancel.order },
          200,
          origin
        );
      }
      return jsonResponse({ ok: true, providerConfirmed: false, order: reqCancel.order }, 200, origin);
    }
    return jsonResponse({ ok: true, providerConfirmed: false, order: reqCancel.order }, 200, origin);
  }

  if (route === 'payments/webhook/payos' && request.method === 'POST') {
    const checksumKey = String(process.env.PAYOS_CHECKSUM_KEY || '').trim();
    if (!checksumKey) {
      return jsonResponse({ ok: false, code: 'CONFIG_REQUIRED', error: 'MISSING_KEY' }, 503, origin);
    }
    let payload: Record<string, unknown>;
    try {
      payload = (await request.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'INVALID_JSON' }, 400, origin);
    }
    const data = (payload.data && typeof payload.data === 'object' ? payload.data : {}) as Record<string, unknown>;
    const signature = String(payload.signature || request.headers.get('x-payos-signature') || '');
    const eventKey = String(
      request.headers.get('x-payos-event-id') ||
        `payos:${String(data.orderCode || '')}:${String(data.reference || data.paymentLinkId || '')}`,
    ).trim();
    const tsHeader = request.headers.get('x-payos-timestamp');
    const timestampSec = tsHeader ? Number(tsHeader) : undefined;
    const repoResolution = resolveRuntimePaymentStore();
    if (!repoResolution.ok || !repoResolution.store) {
      return jsonResponse({ ok: false, code: 'DURABLE_REPOSITORY_REQUIRED', error: repoResolution.errorCode }, 503, origin);
    }
    const processed = await processPayosWebhookTransaction({
      data,
      signature,
      checksumKey,
      eventKey,
      timestampSec: Number.isFinite(timestampSec) ? timestampSec : undefined,
      store: repoResolution.store,
    });
    if (!processed.ok) {
      const code = processed.reason;
      const status =
        code === 'DUPLICATE_EVENT'
          ? 200
          : code === 'INVALID_SIGNATURE' || code === 'REPLAY_WINDOW_EXCEEDED'
            ? 401
            : code === 'ORDER_NOT_FOUND'
              ? 404
              : 400;
      return jsonResponse({ ok: code === 'DUPLICATE_EVENT', code, reason: code }, status, origin);
    }
    return jsonResponse(
      { ok: true, code: processed.reason, orderId: processed.commit?.order?.orderId },
      200,
      origin
    );
  }

  if (route === 'payments/reconcile' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) {
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    }
    if (!isAuthorizedOwnerAdmin(auth.user)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'OWNER_ADMIN_REQUIRED' }, 403, origin);
    }
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'INVALID_JSON' }, 400, origin);
    }
    const repoResolution = resolveRuntimePaymentStore();
    if (!repoResolution.ok || !repoResolution.store) {
      return jsonResponse({ ok: false, code: 'DURABLE_REPOSITORY_REQUIRED', error: repoResolution.errorCode }, 503, origin);
    }
    const result = await repoResolution.store.reconcileManualTransfer({
      orderId: String(body.orderId || ''),
      bankRef: String(body.bankRef || ''),
      receivedAmountVnd: Number(body.receivedAmountVnd),
      adminUid: auth.user.uid,
      note: typeof body.note === 'string' ? body.note : undefined,
    });
    return jsonResponse(result, result.ok ? 200 : 400, origin);
  }

  if (route === 'admin/diagnostics' && request.method === 'GET') {
    const auth = await requireAuthUser();
    if (!auth.ok) {
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    }
    if (!isAuthorizedOwnerAdmin(auth.user)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'OWNER_ADMIN_REQUIRED' }, 403, origin);
    }
    const turnUrls = String(process.env.TURN_URLS || process.env.VITE_TURN_URLS || '').trim();
    const turnConfigured = Boolean(turnUrls && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL);
    const ai = getAiGatewayStatus();
    const storage = getStorageReadiness();
    const rateLimit = getDistributedLimitStatus();
    const erp = getNexoErpStatus();
    const email = getEmailReadiness();
    const payment = getPaymentGatewayReadiness();
    const persistence = getPaymentPersistenceReadiness();
    const sentryConfigured = Boolean(String(process.env.SENTRY_DSN || '').trim());
    const commercial = evaluateCommercialReadiness({
      storageDurable: Boolean(storage.durable),
      rateLimitConfigured: Boolean(rateLimit.configured),
      aiConfigured: Boolean(ai.configured),
      paymentState: payment.state,
      emailState: email.state,
      monitoringState: sentryConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED',
      turnConfigured,
      erpConfigured: Boolean(erp.configured),
    });
    return jsonResponse(
      {
        ok: true,
        version: APP_DEPLOYMENT_VERSION,
        ownerAllowlistCount: getOwnerAdminEmailAllowlist().length,
        commercial,
        services: {
          ai: { configured: ai.configured, state: ai.configured ? 'CONFIGURED' : 'NOT_CONFIGURED' },
          storage: { configured: storage.configured, durable: storage.durable, provider: storage.provider, state: storage.durable ? 'CONFIGURED' : 'DEGRADED' },
          rateLimit: { configured: rateLimit.configured, state: rateLimit.configured ? 'CONFIGURED' : 'DEGRADED' },
          payment,
          paymentPersistence: persistence,
          email,
          sentry: { configured: sentryConfigured, state: sentryConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED' },
          turn: { configured: turnConfigured, state: turnConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED', requiredForOfficeCommercial: false },
          erp: { configured: erp.configured, state: erp.configured ? 'CONFIGURED' : 'NOT_CONFIGURED', requiredForOfficeCommercial: false },
        },
        recentPaymentAudits: await (async () => {
          const r = resolveRuntimePaymentStore();
          return r.ok && r.store ? r.store.listAuditLogs(25) : [];
        })(),
        adminStatuses: {
          payment: mapReadinessToAdminStatus(payment.state, { runtimeProbeVerified: false }),
          email: mapReadinessToAdminStatus(email.state, { runtimeProbeVerified: false }),
          storage: mapReadinessToAdminStatus(storage.durable ? 'CONFIGURED' : storage.configured ? 'DEGRADED' : 'NOT_CONFIGURED'),
          ai: mapReadinessToAdminStatus(ai.configured ? 'CONFIGURED' : 'NOT_CONFIGURED'),
          rateLimit: mapReadinessToAdminStatus(rateLimit.configured ? 'CONFIGURED' : 'NOT_CONFIGURED'),
          sentry: mapReadinessToAdminStatus(sentryConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED'),
          turn: mapReadinessToAdminStatus(turnConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED'),
          erp: mapReadinessToAdminStatus(erp.configured ? 'CONFIGURED' : 'NOT_CONFIGURED'),
        },
        ecosystemPartners: getEcosystemPartnerStatuses(),
        timestamp: new Date().toISOString(),
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'master-data' && request.method === 'GET') {
    return jsonResponse(
      {
        ok: true,
        version: MASTER_DATA_VERSION,
        registry: APPLICATION_REGISTRY_SUMMARY,
        plans: getMasterPlanCatalog(),
        retentionPolicy: DATA_RETENTION_POLICY,
        featureFlagsDefaults: FEATURE_FLAGS_DEFAULTS,
        ecosystemPartners: getEcosystemPartnerStatuses(),
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'billing/plans' && request.method === 'GET') {
    return jsonResponse(
      {
        ok: true,
        currency: 'VND',
        plans: getMasterPlanCatalog(),
        retentionPolicy: DATA_RETENTION_POLICY,
        checkoutEnabled: getPaymentGatewayReadiness().allowsProductionCheckout,
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'ecosystem/partners' && request.method === 'GET') {
    return jsonResponse(
      {
        ok: true,
        partners: getEcosystemPartnerStatuses(),
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'demo/bootstrap' && request.method === 'GET') {
    if (!isDemoModeActive({ DEMO_MODE: process.env.DEMO_MODE, VITE_DEMO_MODE: process.env.VITE_DEMO_MODE })) {
      return jsonResponse(
        {
          ok: false,
          code: 'DEMO_MODE_DISABLED',
          error: 'Demo dataset is strictly disabled outside isolated demo environments.',
        },
        403,
        origin,
        'GET, OPTIONS'
      );
    }
    return jsonResponse(
      {
        ok: true,
        bannerVi: DEMO_ENVIRONMENT_BANNER_VI,
        dataset: defaultDemoWorkspaceStore.snapshot(),
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'payments/refund' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    if (!isAuthorizedOwnerAdmin(auth.user)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'FINANCE_OR_ADMIN_REQUIRED' }, 403, origin);
    }
    const repoResolution = resolveRuntimePaymentStore();
    if (!repoResolution.ok || !repoResolution.store) {
      return jsonResponse({ ok: false, code: 'DURABLE_REPOSITORY_REQUIRED', error: repoResolution.errorCode }, 503, origin);
    }
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'INVALID_JSON' }, 400, origin);
    }
    const refunded = await repoResolution.store.recordRefund({
      refundId: String(body.refundId || `ref_${Date.now()}`).trim(),
      orderId: String(body.orderId || '').trim(),
      amountVnd: Number(body.amountVnd),
      reason: String(body.reason || 'Hoàn tiền theo yêu cầu').trim(),
      approvedByAdminUid: auth.user.uid,
    });
    return jsonResponse(refunded, refunded.ok ? 200 : 400, origin);
  }

  if (route === 'admin/health-probe' && request.method === 'GET') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    if (!isAuthorizedOwnerAdmin(auth.user)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'OWNER_ADMIN_REQUIRED' }, 403, origin);
    }
    const probe = await probePaymentRepositoryHealth();
    return jsonResponse({ ok: probe.ok, version: APP_DEPLOYMENT_VERSION, repositoryProbe: probe }, probe.ok ? 200 : 503, origin, 'GET, OPTIONS');
  }

  if (route === 'demo/reset' && request.method === 'POST') {
    if (!isDemoModeActive({ DEMO_MODE: process.env.DEMO_MODE, VITE_DEMO_MODE: process.env.VITE_DEMO_MODE })) {
      return jsonResponse({ ok: false, code: 'DEMO_MODE_DISABLED', error: 'Demo reset forbidden outside demo mode.' }, 403, origin);
    }
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    if (!isAuthorizedOwnerAdmin(auth.user)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'DEMO_ADMIN_REQUIRED' }, 403, origin);
    }
    return jsonResponse({ ok: true, dataset: defaultDemoWorkspaceStore.reset(auth.user.uid) }, 200, origin);
  }

  // ---- VinaMail 360 Pro Dispatched Routes (0 extra Vercel serverless functions) ----
  if (route === 'mail/status' && request.method === 'GET') {
    const mode = process.env.DEMO_MODE === 'true' || process.env.MAIL_DEMO_ENABLED === 'true' ? 'demo' : 'production';
    const repoRes = resolveMailRepository(process.env);
    return jsonResponse({
      ok: true,
      module: 'vinamail_360_pro',
      version: APP_DEPLOYMENT_VERSION,
      mode,
      syncEnabled: process.env.MAIL_SYNC_ENABLED === 'true',
      sendEnabled: process.env.MAIL_SEND_ENABLED === 'true',
      aiEnabled: Boolean(process.env.GEMINI_API_KEY) && process.env.MAIL_AI_ENABLED !== 'false',
      encryptionKeyConfigured: loadMailEncryptionKeyRing(process.env).ok,
      durableQueueKind: repoRes.ok ? repoRes.repo.kind : 'unconfigured',
    }, 200, origin, 'GET, OPTIONS');
  }

  if (route === 'mail/integrations' && request.method === 'GET') {
    return jsonResponse({ ok: true, integrations: getMailIntegrationsRegistry() }, 200, origin, 'GET, OPTIONS');
  }

  if (route === 'mail/setup-status' && request.method === 'GET') {
    return jsonResponse({ ok: true, version: APP_DEPLOYMENT_VERSION, items: getMailSetupCenterStatus() }, 200, origin, 'GET, OPTIONS');
  }

  if (route === 'mail/discover' && request.method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as { email?: string; skipDns?: boolean };
    const result = await discoverMailProvider(String(body.email || ''), { skipDns: Boolean(body.skipDns) });
    if (!result) return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Invalid email address.' }, 400, origin);
    return jsonResponse({ ok: true, discovery: result }, 200, origin);
  }

  if (route === 'mail/oauth/init' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const body = (await request.json().catch(() => ({}))) as {
      provider?: string;
      orgId?: string;
      loginHint?: string;
      includeCalendar?: boolean;
      includeContacts?: boolean;
      sharedMailbox?: boolean;
      zohoRegion?: string;
    };
    const res = await initiateMailOAuthConnection({
      ownerUid: auth.user.uid,
      orgId: String(body.orgId || 'personal'),
      provider: String(body.provider || 'gmail'),
      loginHint: body.loginHint ? String(body.loginHint) : undefined,
      includeCalendar: Boolean(body.includeCalendar),
      includeContacts: Boolean(body.includeContacts),
      sharedMailbox: Boolean(body.sharedMailbox),
      zohoRegion: body.zohoRegion ? String(body.zohoRegion) : undefined,
    });
    if (!res.ok) return jsonResponse({ ok: false, code: res.code, error: res.error }, res.status, origin);
    return jsonResponse({ ok: true, authUrl: res.authUrl, state: res.state, attemptId: res.attemptId, redirectUri: res.redirectUri, expiresAtMs: res.expiresAtMs }, 200, origin);
  }

  if (
    (route === 'mail/oauth/callback/google' ||
      route === 'mail/oauth/callback/microsoft' ||
      route === 'mail/oauth/callback/zoho') &&
    request.method === 'GET'
  ) {
    const family = route.endsWith('google') ? 'google' : route.endsWith('microsoft') ? 'microsoft' : 'zoho';
    const cbUrl = new URL(request.url);
    const oauthErr = cbUrl.searchParams.get('error');
    if (oauthErr) {
      return jsonResponse({ ok: false, code: 'OAUTH_DENIED', error: oauthErr.slice(0, 120) }, 400, origin, 'GET, OPTIONS');
    }
    const code = String(cbUrl.searchParams.get('code') || '');
    const state = String(cbUrl.searchParams.get('state') || '');
    const cbRes = await completeMailOAuthCallback({ family, code, state });
    if (!cbRes.ok) {
      return jsonResponse({ ok: false, code: cbRes.code, error: cbRes.error }, cbRes.status, origin, 'GET, OPTIONS');
    }
    return jsonResponse({
      ok: true,
      account: { id: cbRes.account.id, email: cbRes.account.email, provider: cbRes.account.provider, status: cbRes.account.status },
      reusedExistingAccount: cbRes.reusedExistingAccount,
      grantedScopesCount: cbRes.grantedScopes.length,
    }, 200, origin, 'GET, OPTIONS');
  }

  if (route === 'mail/accounts' && request.method === 'GET') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin, 'GET, OPTIONS');
    const repoRes = resolveMailRepository(process.env);
    if (!repoRes.ok) return jsonResponse({ ok: false, code: 'DURABLE_DB_REQUIRED', error: repoRes.error }, 503, origin, 'GET, OPTIONS');
    const accounts = await repoRes.repo.listAccountsForUser(auth.user.uid);
    return jsonResponse({ ok: true, accounts }, 200, origin, 'GET, OPTIONS');
  }

  if (route === 'mail/accounts/disconnect' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const body = (await request.json().catch(() => ({}))) as {
      accountId?: string;
      action?: 'disconnect_only' | 'disconnect_and_clear_cache' | 'revoke_and_clear_cache';
    };
    const accountId = String(body.accountId || '').trim();
    if (!accountId) return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'accountId required.' }, 400, origin);
    const repoRes = resolveMailRepository(process.env);
    if (!repoRes.ok) return jsonResponse({ ok: false, code: 'DURABLE_DB_REQUIRED', error: repoRes.error }, 503, origin);
    const action = body.action === 'revoke_and_clear_cache' || body.action === 'disconnect_and_clear_cache' ? body.action : 'disconnect_only';
    const res = await disconnectMailAccountSafely({ ownerUid: auth.user.uid, accountId, action, repo: repoRes.repo });
    return jsonResponse(res, res.ok ? 200 : 403, origin);
  }

  if (route === 'mail/sync' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const body = (await request.json().catch(() => ({}))) as { accountId?: string; idempotencyKey?: string; orgId?: string; provider?: string };
    const accountId = String(body.accountId || '').trim();
    const idempotencyKey = String(body.idempotencyKey || `${auth.user.uid}:${accountId}:${Math.floor(Date.now() / 30_000)}`);
    if (!accountId) return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'accountId required.' }, 400, origin);
    const mode = process.env.DEMO_MODE === 'true' || process.env.MAIL_DEMO_ENABLED === 'true' ? 'demo' : 'production';
    const result = await runBoundedSyncJob({
      accountId,
      idempotencyKey,
      mode,
      ownerUid: auth.user.uid,
      orgId: body.orgId,
      provider: body.provider,
    });
    return jsonResponse({ ...result, accountId }, result.ok ? 200 : result.status === 'locked' ? 409 : 503, origin);
  }

  if (route === 'mail/send' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const body = (await request.json().catch(() => ({}))) as {
      accountId?: string;
      to?: string[];
      cc?: string[];
      bcc?: string[];
      subject?: string;
      bodyText?: string;
      bodyHtml?: string;
      idempotencyKey?: string;
      scheduledAtMs?: number;
    };
    const accountId = String(body.accountId || '').trim();
    const to = Array.isArray(body.to) ? body.to.map((e) => String(e).trim()).filter(Boolean) : [];
    const subject = String(body.subject || '').trim();
    if (!accountId || !to.length || !subject) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'accountId, to[], and subject are required.' }, 400, origin);
    }
    if (process.env.MAIL_SEND_ENABLED !== 'true') {
      return jsonResponse({ ok: false, code: 'MAIL_SEND_DISABLED', error: 'Production sending is locked (MAIL_SEND_ENABLED=false).' }, 503, origin);
    }
    const repoRes = resolveMailRepository(process.env);
    if (!repoRes.ok) return jsonResponse({ ok: false, code: 'DURABLE_DB_REQUIRED', error: repoRes.error }, 503, origin);
    const account = await repoRes.repo.getAccount(accountId);
    if (!account || account.ownerUid !== auth.user.uid) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'Sender account not owned by authenticated user.' }, 403, origin);
    }
    const now = Date.now();
    const idem = String(body.idempotencyKey || `${auth.user.uid}:${accountId}:${subject}:${Math.floor(now / 60_000)}`);
    const { job, reused } = await repoRes.repo.enqueueSendJobIdempotent({
      jobId: `send_${hashOAuthState(idem).slice(0, 24)}`,
      accountId,
      ownerUid: auth.user.uid,
      orgId: account.orgId,
      provider: account.provider,
      idempotencyKey: idem,
      clientMessageId: generateDeterministicMessageId(account.email.split('@')[1]),
      fromEmail: account.email,
      to,
      cc: Array.isArray(body.cc) ? body.cc.map(String) : [],
      bcc: Array.isArray(body.bcc) ? body.bcc.map(String) : [],
      subject,
      bodyText: String(body.bodyText || ''),
      bodyHtml: body.bodyHtml ? String(body.bodyHtml) : undefined,
      attachmentRefs: [],
      status: 'QUEUED',
      attempts: 0,
      maxAttempts: 1,
      sendAtMs: body.scheduledAtMs && body.scheduledAtMs > now ? Number(body.scheduledAtMs) : now,
      createdAtMs: now,
      updatedAtMs: now,
    });
    if (reused) return jsonResponse({ ok: true, reused: true, job }, 200, origin);
    if (job.sendAtMs <= now + 1000) {
      const done = await executeSendJobSafely(job, repoRes.repo);
      return jsonResponse({ ok: done.status === 'ACCEPTED', job: done }, done.status === 'ACCEPTED' ? 200 : 502, origin);
    }
    return jsonResponse({ ok: true, reused: false, job }, 202, origin);
  }

  if (route === 'mail/validate-imap' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const body = (await request.json().catch(() => ({}))) as { imapHost?: string; imapPort?: number; smtpHost?: string; smtpPort?: number; checkDns?: boolean };
    const check = validateImapSmtpServerConfig({
      imapHost: String(body.imapHost || ''),
      imapPort: Number(body.imapPort || 993),
      smtpHost: String(body.smtpHost || ''),
      smtpPort: Number(body.smtpPort || 465),
    });
    if (!check.ok) return jsonResponse(check, 400, origin);
    if (body.checkDns) {
      const imapDns = await resolveAndValidateMailHost(String(body.imapHost || ''), { port: Number(body.imapPort || 993), allowedPorts: [143, 993] });
      if (!imapDns.ok) return jsonResponse({ ok: false, error: `IMAP_DNS_BLOCKED:${imapDns.reason}` }, 400, origin);
      const smtpDns = await resolveAndValidateMailHost(String(body.smtpHost || ''), { port: Number(body.smtpPort || 465), allowedPorts: [465, 587] });
      if (!smtpDns.ok) return jsonResponse({ ok: false, error: `SMTP_DNS_BLOCKED:${smtpDns.reason}` }, 400, origin);
      return jsonResponse({ ok: true, imapPinnedAddress: imapDns.pinnedAddress, smtpPinnedAddress: smtpDns.pinnedAddress }, 200, origin);
    }
    return jsonResponse(check, 200, origin);
  }

  if (route === 'mail/test-connection' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const body = (await request.json().catch(() => ({}))) as {
      imapHost?: string; imapPort?: number; smtpHost?: string; smtpPort?: number; username?: string; password?: string;
    };
    if (!body.imapHost || !body.username || !body.password) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'imapHost, username, and password required.' }, 400, origin);
    }
    const imapCheck = await testImapConnectionAndListFolders({
      imapHost: String(body.imapHost),
      imapPort: Number(body.imapPort || 993),
      username: String(body.username),
      password: String(body.password),
    });
    const smtpCheck = body.smtpHost
      ? await testAndSendViaSmtp({
          smtpHost: String(body.smtpHost),
          smtpPort: Number(body.smtpPort || 465),
          username: String(body.username),
          password: String(body.password),
        })
      : null;
    const ok = imapCheck.ok && (!smtpCheck || smtpCheck.ok);
    return jsonResponse({ ok, status: ok ? 'CONNECTION TEST PASSED' : 'CONNECTION TEST FAILED', imap: imapCheck, smtp: smtpCheck }, ok ? 200 : 400, origin);
  }

  if (route === 'mail/search' && request.method === 'GET') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin, 'GET, OPTIONS');
    const url = new URL(request.url);
    const q = String(url.searchParams.get('q') || '');
    const accountId = url.searchParams.get('accountId') || undefined;
    const includeProviderSearch = url.searchParams.get('provider') === '1';
    const repoRes = resolveMailRepository(process.env);
    if (!repoRes.ok) return jsonResponse({ ok: false, code: 'DURABLE_DB_REQUIRED', error: repoRes.error }, 503, origin, 'GET, OPTIONS');
    const result = await runHybridFederatedSearch({ ownerUid: auth.user.uid, query: q, accountId, repo: repoRes.repo, includeProviderSearch });
    return jsonResponse({ ok: true, ...result }, 200, origin, 'GET, OPTIONS');
  }

  if ((route === 'mail/calendar/sync' || route === 'mail/contacts/sync') && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    const body = (await request.json().catch(() => ({}))) as { accountId?: string; syncToken?: string };
    if (!body.accountId) return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'accountId required.' }, 400, origin);
    const repoRes = resolveMailRepository(process.env);
    if (!repoRes.ok) return jsonResponse({ ok: false, code: 'DURABLE_DB_REQUIRED', error: repoRes.error }, 503, origin);
    const kind = route.includes('calendar') ? 'calendar' : 'contacts';
    const res = await syncCalendarOrContactsForAccount({ ownerUid: auth.user.uid, accountId: String(body.accountId), kind, syncToken: body.syncToken, repo: repoRes.repo });
    return jsonResponse(res, res.ok ? 200 : 400, origin);
  }

  if (route === 'mail/jobs/run' && request.method === 'POST') {
    const bearer = parseBearerToken(request.headers.get('authorization'));
    const cronSecret = String(process.env.CRON_SECRET || '').trim();
    const workerSecret = String(process.env.MAIL_WORKER_SECRET || '').trim();
    const authorized = Boolean(
      bearer &&
      ((cronSecret && timingSafeEquals(bearer, cronSecret)) || (workerSecret && timingSafeEquals(bearer, workerSecret))),
    );
    if (!authorized) {
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: 'Valid CRON_SECRET or MAIL_WORKER_SECRET required.' }, 401, origin);
    }
    const repoRes = resolveMailRepository(process.env);
    if (!repoRes.ok) return jsonResponse({ ok: false, code: 'DURABLE_DB_REQUIRED', error: repoRes.error }, 503, origin);
    const workerId = `cron_${Date.now()}`;
    const job = await repoRes.repo.claimNextSyncJobAtomic(workerId, Date.now(), 55_000);
    if (!job) return jsonResponse({ ok: true, claimed: false, message: 'No queued sync jobs.' }, 200, origin);
    const outcome = await processClaimedSyncJob(job, repoRes.repo);
    return jsonResponse({ ok: true, claimed: true, jobId: job.jobId, ...outcome }, 200, origin);
  }

  // ---- V4.9 TIM Ecosystem Connect V1.0 Dispatched Routes (0 extra Vercel serverless functions) ----
  const stripCredentialHash = (c: ScopedApiCredentialRecord) => ({
    credentialId: c.credentialId,
    label: c.label,
    appId: c.appId,
    workspaceId: c.workspaceId,
    orgId: c.orgId,
    allowedWorkbookIds: c.allowedWorkbookIds,
    tokenPrefix: c.tokenPrefix,
    scopes: c.scopes,
    createdByUid: c.createdByUid,
    createdAtMs: c.createdAtMs,
    expiresAtMs: c.expiresAtMs,
    revokedAtMs: c.revokedAtMs,
  });

  if (route === 'connect/registry' && request.method === 'GET') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin, 'GET, OPTIONS');
    if (!isAuthorizedOwnerAdmin(auth.user, activeEnv)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'OWNER_ADMIN_REQUIRED' }, 403, origin, 'GET, OPTIONS');
    }
    const sheetRepoRes = resolveRuntimeVinaSheetRepository({ env: activeEnv, overrideRepo: deps?.sheetDataRepo });
    const recentAudits = runtimeEcosystemEventBus.getRecentAudits(50);
    const lastSuccessSync = recentAudits.find(
      (a) =>
        (a.action.includes('sync') || a.action.startsWith('sheets.v1.mutate')) &&
        (a.outcome === 'allow' || a.outcome === 'dry_run')
    );
    const recentErrorCount = recentAudits.filter((a) => a.outcome === 'error').length;
    return jsonResponse(
      {
        ok: true,
        apiVersion: 'v1',
        apps: TIM_ECOSYSTEM_APPS,
        connections: detectExistingConnections(activeEnv),
        credentials: getRuntimeCredentials().map(stripCredentialHash),
        allScopes: ALL_ECOSYSTEM_SCOPES,
        sheetPersistence: {
          ok: sheetRepoRes.ok,
          mode: sheetRepoRes.mode,
          errorCode: sheetRepoRes.errorCode,
          noteVi: sheetRepoRes.noteVi,
          noteEn: sheetRepoRes.noteEn,
        },
        backupProcedures: BACKUP_RECOVERY_PROCEDURES,
        lastSuccessfulSyncAtMs: lastSuccessSync?.timestampMs ?? null,
        recentErrorCount,
        timestamp: new Date().toISOString(),
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'connect/test' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    if (!isAuthorizedOwnerAdmin(auth.user, activeEnv)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'OWNER_ADMIN_REQUIRED' }, 403, origin);
    }
    const rl = checkScopedRateLimit({ key: `connect:test:${auth.user.uid}`, maxRequests: 20, windowMs: 60_000 });
    if (!rl.allowed) {
      return jsonResponse({ ok: false, code: 'RATE_LIMITED', error: 'Too many connection checks. Please wait.' }, 429, origin);
    }
    const startedAt = Date.now();
    const body = (await request.json().catch(() => ({}))) as { connectionId?: string };
    const connectionId = String(body.connectionId || '').trim();
    const connections = detectExistingConnections(activeEnv);
    const target = connections.find((c) => c.id === connectionId);
    if (!target) {
      return jsonResponse({ ok: false, code: 'NOT_FOUND', error: `Unknown connectionId: ${connectionId}` }, 404, origin);
    }
    const latencyMs = Math.max(1, Date.now() - startedAt);
    runtimeEcosystemEventBus.recordAudit({
      action: 'connect.test',
      actor: auth.user.uid,
      appId: TIM_ECOSYSTEM_APPS.some((a) => a.id === target.id) ? (target.id as TimEcosystemAppId) : undefined,
      outcome: target.status === 'CONNECTED' || target.status === 'CONTRACT_VERIFIED' ? 'allow' : 'error',
      reason: `${target.id}:${target.status}`,
    });
    return jsonResponse(
      {
        ok: true,
        apiVersion: 'v1',
        connectionId: target.id,
        status: target.status,
        latencyMs,
        missingEnvKeys: target.missingEnvKeys,
        checkedAt: new Date().toISOString(),
        noteVi:
          target.category === 'ecosystem_partner' && target.status !== 'NOT_CONNECTED'
            ? 'Đã xác minh hợp đồng v1 và biến môi trường. Chưa thực hiện ping live tới đối tác.'
            : target.detailVi,
        noteEn:
          target.category === 'ecosystem_partner' && target.status !== 'NOT_CONNECTED'
            ? 'Verified v1 contract and env keys. Live partner ping has not been executed.'
            : target.detailEn,
      },
      200,
      origin
    );
  }

  if (route === 'connect/audit' && request.method === 'GET') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin, 'GET, OPTIONS');
    if (!isAuthorizedOwnerAdmin(auth.user, activeEnv)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'OWNER_ADMIN_REQUIRED' }, 403, origin, 'GET, OPTIONS');
    }
    const reqUrl = new URL(request.url);
    const limitParam = Number(reqUrl.searchParams.get('limit') || 30);
    const limit = Number.isFinite(limitParam) ? Math.min(100, Math.max(1, Math.floor(limitParam))) : 30;
    return jsonResponse(
      {
        ok: true,
        apiVersion: 'v1',
        audits: runtimeEcosystemEventBus.getRecentAudits(limit),
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'connect/credentials' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    if (!isAuthorizedOwnerAdmin(auth.user, activeEnv)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'OWNER_ADMIN_REQUIRED' }, 403, origin);
    }
    const body = (await request.json().catch(() => ({}))) as {
      action?: 'issue' | 'revoke';
      credentialId?: string;
      label?: string;
      appId?: string;
      workspaceId?: string;
      orgId?: string;
      allowedWorkbookIds?: string[];
      scopes?: string[];
      ttlDays?: number;
      webhookUrl?: string;
    };
    if (body.action === 'revoke') {
      const credentialId = String(body.credentialId || '').trim();
      if (!credentialId) {
        return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'credentialId is required.' }, 400, origin);
      }
      const revoked = revokeRuntimeCredential(credentialId);
      if (!revoked) {
        return jsonResponse({ ok: false, code: 'NOT_FOUND', error: 'Credential not found or already revoked.' }, 404, origin);
      }
      runtimeEcosystemEventBus.recordAudit({
        action: 'connect.credential.revoke',
        actor: auth.user.uid,
        outcome: 'allow',
        reason: credentialId,
      });
      return jsonResponse({ ok: true, apiVersion: 'v1', revoked: true, credentialId }, 200, origin);
    }

    const appId = String(body.appId || '').trim() as TimEcosystemAppId;
    const workspaceId = String(body.workspaceId || '').trim();
    const orgId = String(body.orgId || '').trim();
    if (!appId || !workspaceId || !orgId) {
      return jsonResponse(
        { ok: false, code: 'VALIDATION_ERROR', error: 'appId, workspaceId, and orgId are required (blanket access is forbidden).' },
        400,
        origin
      );
    }
    if (body.webhookUrl) {
      const urlCheck = validateWebhookEndpointUrl(body.webhookUrl);
      if (!urlCheck.ok) {
        return jsonResponse({ ok: false, code: 'INVALID_WEBHOOK_URL', error: urlCheck.reason }, 400, origin);
      }
    }
    const validApp = TIM_ECOSYSTEM_APPS.some((a) => a.id === appId) || appId === 'custom_tim_app';
    if (!validApp) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: `Unknown appId: ${appId}` }, 400, origin);
    }
    const scopes = Array.isArray(body.scopes)
      ? body.scopes.map((s) => String(s) as EcosystemPermissionScope)
      : [];
    try {
      const { record, rawTokenOnce } = issueScopedApiCredential({
        label: String(body.label || appId),
        appId,
        workspaceId,
        orgId,
        allowedWorkbookIds: Array.isArray(body.allowedWorkbookIds)
          ? body.allowedWorkbookIds.map((w) => String(w).trim()).filter(Boolean)
          : undefined,
        scopes,
        createdByUid: auth.user.uid,
        ttlDays: typeof body.ttlDays === 'number' ? body.ttlDays : undefined,
      });
      addRuntimeCredential(record);
      runtimeEcosystemEventBus.recordAudit({
        action: 'connect.credential.issue',
        actor: auth.user.uid,
        appId,
        workspaceId,
        outcome: 'allow',
        reason: `${record.credentialId}:scopes=${record.scopes.join(',')}`,
      });
      return jsonResponse(
        {
          ok: true,
          apiVersion: 'v1',
          rawTokenOnce,
          credential: stripCredentialHash(record),
        },
        201,
        origin
      );
    } catch (err) {
      return jsonResponse(
        { ok: false, code: 'VALIDATION_ERROR', error: err instanceof Error ? err.message : 'CREDENTIAL_ISSUE_FAILED' },
        400,
        origin
      );
    }
  }

  if (route === 'connect/sheets/batch' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as {
      workbookId?: string;
      sheetName?: string;
      workspaceId?: string;
      expectedRevision?: number;
      currentRevision?: number;
      operation?: 'read' | 'append' | 'update';
      mappings?: SheetSchemaFieldMapping[];
      rows?: Record<string, unknown>[];
    } | null;
    if (!body || !body.workbookId || !body.sheetName || !body.workspaceId) {
      return jsonResponse(
        { ok: false, code: 'VALIDATION_ERROR', error: 'workbookId, sheetName, and workspaceId are required.' },
        400,
        origin
      );
    }
    const operation: 'read' | 'append' | 'update' =
      body.operation === 'read' || body.operation === 'update' ? body.operation : 'append';
    const requiredScope: EcosystemPermissionScope = operation === 'read' ? 'sheets:read' : 'sheets:write';

    let actorLabel = '';
    let actorAppId: TimEcosystemAppId | undefined;
    const rawBearer = parseBearerToken(request.headers.get('authorization'));
    if (rawBearer && rawBearer.startsWith('vot_v1_')) {
      const credCheck = verifyScopedApiCredential({
        rawToken: rawBearer,
        records: getRuntimeCredentials(),
        requiredScope,
        workspaceId: String(body.workspaceId),
      });
      if (!credCheck.ok) {
        const denyStatus = credCheck.reason === 'SCOPE_DENIED' || credCheck.reason === 'WORKSPACE_DENIED' ? 403 : 401;
        runtimeEcosystemEventBus.recordAudit({
          action: 'connect.sheets.batch',
          actor: 'scoped_token',
          workspaceId: String(body.workspaceId),
          outcome: 'deny',
          reason: credCheck.reason,
        });
        return jsonResponse({ ok: false, code: credCheck.reason, error: `Scoped credential rejected: ${credCheck.reason}` }, denyStatus, origin);
      }
      actorLabel = `cred:${credCheck.record.credentialId}`;
      actorAppId = credCheck.record.appId;
    } else {
      const auth = await requireAuthUser();
      if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
      actorLabel = auth.user.uid;
    }

    const rl = checkScopedRateLimit({ key: `connect:sheets:${actorLabel}`, maxRequests: 60, windowMs: 60_000 });
    if (!rl.allowed) {
      return jsonResponse({ ok: false, code: 'RATE_LIMITED', error: 'Sheet batch rate limit exceeded.' }, 429, origin);
    }

    const result = validateAndMapSheetBatch({
      workbookId: String(body.workbookId),
      sheetName: String(body.sheetName),
      workspaceId: String(body.workspaceId),
      expectedRevision: Number(body.expectedRevision ?? 0),
      currentRevision: Number(body.currentRevision ?? 0),
      operation,
      mappings: Array.isArray(body.mappings) ? body.mappings : [],
      rows: Array.isArray(body.rows) ? body.rows : [],
    });
    runtimeEcosystemEventBus.recordAudit({
      action: 'connect.sheets.batch',
      actor: actorLabel,
      appId: actorAppId,
      workspaceId: String(body.workspaceId),
      outcome: result.ok ? 'allow' : 'deny',
      reason: result.ok ? `OK:rows=${result.mappedRows.length}` : result.code,
    });
    if (!result.ok) {
      return jsonResponse({ ok: false, code: result.code, errors: result.errors }, result.status, origin);
    }
    return jsonResponse({ apiVersion: 'v1', ...result }, 200, origin);
  }

  if (route === 'connect/automation/run' && request.method === 'POST') {
    const auth = await requireAuthUser();
    if (!auth.ok) return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: auth.error }, auth.status, origin);
    if (!isAuthorizedOwnerAdmin(auth.user, activeEnv)) {
      return jsonResponse({ ok: false, code: 'FORBIDDEN', error: 'OWNER_ADMIN_REQUIRED' }, 403, origin);
    }
    const body = (await request.json().catch(() => ({}))) as {
      workflowId?: string;
      name?: string;
      workspaceId?: string;
      trigger?: AutomationTriggerType;
      conditionField?: string;
      conditionEquals?: string | number | boolean;
      actionKind?: 'internal_notification' | 'sheet_append_contract' | 'external_webhook';
      requiresApprovalGate?: boolean;
      approvedByUid?: string;
      webhookUrl?: string;
      payload?: Record<string, unknown>;
      dryRun?: boolean;
    };
    if (body.actionKind === 'external_webhook' && body.webhookUrl) {
      const urlCheck = validateWebhookEndpointUrl(body.webhookUrl);
      if (!urlCheck.ok) {
        return jsonResponse({ ok: false, code: 'INVALID_WEBHOOK_URL', error: urlCheck.reason }, 400, origin);
      }
    }
    const dryRun = body.dryRun === false ? false : true;
    const actionKind =
      body.actionKind === 'sheet_append_contract' || body.actionKind === 'external_webhook'
        ? body.actionKind
        : 'internal_notification';
    const trigger: AutomationTriggerType =
      body.trigger === 'schedule' || body.trigger === 'webhook' || body.trigger === 'data_change'
        ? body.trigger
        : 'manual';

    const result = evaluateAutomationWorkflow({
      workflow: {
        workflowId: String(body.workflowId || 'wf_connect_check').slice(0, 80),
        name: String(body.name || 'Connect Dry-Run Workflow').slice(0, 120),
        workspaceId: String(body.workspaceId || 'default'),
        trigger,
        conditionField: body.conditionField ? String(body.conditionField) : undefined,
        conditionEquals: body.conditionEquals,
        actionKind,
        requiresApprovalGate: Boolean(body.requiresApprovalGate),
        approvedByUid: body.approvedByUid ? String(body.approvedByUid) : undefined,
        maxRetries: 3,
      },
      payload: body.payload && typeof body.payload === 'object' ? body.payload : {},
      dryRun,
      externalOutboundApproved: activeEnv.AUTOMATION_EXTERNAL_OUTBOUND_APPROVED === 'true',
    });
    runtimeEcosystemEventBus.recordAudit({
      action: 'connect.automation.run',
      actor: auth.user.uid,
      workspaceId: String(body.workspaceId || 'default'),
      outcome: result.mode === 'dry_run' ? 'dry_run' : result.status === 'completed' ? 'allow' : 'deny',
      reason: `${result.workflowId}:${result.status}`,
    });
    return jsonResponse({ ok: true, apiVersion: 'v1', result }, 200, origin);
  }

  if (route === 'connect/webhooks/inbound' && request.method === 'POST') {
    const rawBody = await request.text();
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawBody || '{}') as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'INVALID_JSON' }, 400, origin);
    }
    const appId = String(request.headers.get('x-tim-app') || parsed.appId || '').trim() as TimEcosystemAppId;
    const app = TIM_ECOSYSTEM_APPS.find((a) => a.id === appId);
    if (!app) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'UNKNOWN_ECOSYSTEM_APP' }, 400, origin);
    }
    const secret = String(activeEnv[app.envSecretKey] || '').trim();
    if (!secret) {
      return jsonResponse(
        { ok: false, code: 'CONFIG_REQUIRED', error: `Missing partner webhook secret env (${app.envSecretKey}).` },
        503,
        origin
      );
    }
    const rl = checkScopedRateLimit({ key: `connect:webhook:${app.id}`, maxRequests: 120, windowMs: 60_000 });
    if (!rl.allowed) {
      return jsonResponse({ ok: false, code: 'RATE_LIMITED', error: 'Webhook rate limit exceeded.' }, 429, origin);
    }
    const sigCheck = verifyEcosystemWebhookSignature({
      secret,
      timestampHeader: request.headers.get(app.timestampHeader),
      signatureHeader: request.headers.get(app.signatureHeader),
      rawBody,
      maxReplaySkewSec: app.maxReplaySkewSec,
    });
    if (!sigCheck.ok) {
      runtimeEcosystemEventBus.recordAudit({
        action: 'connect.webhook.inbound',
        actor: app.id,
        appId: app.id,
        outcome: 'deny',
        reason: sigCheck.reason,
      });
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: sigCheck.reason }, 401, origin);
    }
    const eventType = String(parsed.eventType || '').trim();
    const idempotencyKey = String(parsed.idempotencyKey || parsed.eventId || '').trim();
    const workspaceId = String(parsed.workspaceId || '').trim();
    if (!eventType || !idempotencyKey || !workspaceId) {
      return jsonResponse(
        { ok: false, code: 'VALIDATION_ERROR', error: 'eventType, idempotencyKey (or eventId), and workspaceId are required.' },
        400,
        origin
      );
    }
    const published = await runtimeEcosystemEventBus.publish({
      eventId: String(parsed.eventId || idempotencyKey),
      apiVersion: 'v1',
      sourceApp: app.id,
      eventType,
      workspaceId,
      occurredAtMs: Date.now(),
      payload: (parsed.payload && typeof parsed.payload === 'object' ? parsed.payload : {}) as Record<string, unknown>,
      idempotencyKey,
    });
    return jsonResponse({ ok: true, apiVersion: 'v1', appId: app.id, ...published }, 200, origin);
  }

  // ---- V4.9.1 VinaSheet Data API V1 & SOCIVI Integration Routes (0 extra Vercel serverless functions) ----
  const authorizeSheetApiCaller = async (params: {
    requiredScope: EcosystemPermissionScope;
    workspaceId: string;
    workbookId?: string;
    actionName: string;
  }): Promise<
    | { ok: true; actor: string; appId?: TimEcosystemAppId; allowedWorkbookIds?: string[] }
    | { ok: false; status: number; code: string; error: string }
  > => {
    const rawBearer = parseBearerToken(request.headers.get('authorization'));
    if (rawBearer && rawBearer.startsWith('vot_v1_')) {
      const check = verifyScopedApiCredential({
        rawToken: rawBearer,
        records: getRuntimeCredentials(),
        requiredScope: params.requiredScope,
        workspaceId: params.workspaceId,
        workbookId: params.workbookId,
      });
      if (!check.ok) {
        const denyStatus =
          check.reason === 'SCOPE_DENIED' ||
          check.reason === 'WORKSPACE_DENIED' ||
          check.reason === 'WORKBOOK_DENIED'
            ? 403
            : 401;
        runtimeEcosystemEventBus.recordAudit({
          action: params.actionName,
          actor: 'scoped_token',
          workspaceId: params.workspaceId,
          outcome: 'deny',
          reason: check.reason,
        });
        return { ok: false, status: denyStatus, code: check.reason, error: `Scoped credential rejected: ${check.reason}` };
      }
      return {
        ok: true,
        actor: `cred:${check.record.credentialId}`,
        appId: check.record.appId,
        allowedWorkbookIds: check.record.allowedWorkbookIds,
      };
    }
    const auth = await requireAuthUser();
    if (!auth.ok) return { ok: false, status: auth.status, code: 'UNAUTHORIZED', error: auth.error };
    if (!isAuthorizedOwnerAdmin(auth.user, activeEnv)) {
      return { ok: false, status: 403, code: 'FORBIDDEN', error: 'OWNER_ADMIN_OR_SCOPED_KEY_REQUIRED' };
    }
    return { ok: true, actor: auth.user.uid };
  };

  const getDurableSheetRepo = () =>
    resolveRuntimeVinaSheetRepository({ env: activeEnv, overrideRepo: deps?.sheetDataRepo });

  const failDurableRepoResponse = (repoRes: ReturnType<typeof getDurableSheetRepo>, methods = 'POST, OPTIONS') =>
    jsonResponse(
      {
        ok: false,
        code: 'DURABLE_REPOSITORY_REQUIRED',
        error: repoRes.errorCode || 'UNAVAILABLE',
        persistenceMode: repoRes.mode,
        detailVi: repoRes.noteVi,
        detailEn: repoRes.noteEn,
      },
      503,
      origin,
      methods
    );

  if (route === 'sheets/v1/workbooks' && request.method === 'GET') {
    const reqUrl = new URL(request.url);
    const workspaceId = String(reqUrl.searchParams.get('workspaceId') || '').trim();
    if (!workspaceId) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'workspaceId query param is required.' }, 400, origin, 'GET, OPTIONS');
    }
    const authz = await authorizeSheetApiCaller({
      requiredScope: 'sheets:read',
      workspaceId,
      actionName: 'sheets.v1.workbooks.list',
    });
    if (!authz.ok) {
      return jsonResponse({ ok: false, code: authz.code, error: authz.error }, authz.status, origin, 'GET, OPTIONS');
    }
    const rl = checkScopedRateLimit({ key: `sheets:v1:${authz.actor}`, maxRequests: 60, windowMs: 60_000 });
    if (!rl.allowed) return jsonResponse({ ok: false, code: 'RATE_LIMITED', error: 'Rate limit exceeded.' }, 429, origin, 'GET, OPTIONS');

    const repoRes = getDurableSheetRepo();
    if (!repoRes.ok || !repoRes.repo) return failDurableRepoResponse(repoRes, 'GET, OPTIONS');

    try {
      const workbooks = await repoRes.repo.listWorkbooks(workspaceId, authz.allowedWorkbookIds);
      return jsonResponse(
        {
          ok: true,
          apiVersion: 'v1',
          workspaceId,
          persistenceMode: repoRes.mode,
          workbooks,
        },
        200,
        origin,
        'GET, OPTIONS'
      );
    } catch (err) {
      return jsonResponse(
        { ok: false, code: 'PERSISTENCE_ERROR', error: err instanceof Error ? err.message : 'Failed to list workbooks.' },
        503,
        origin,
        'GET, OPTIONS'
      );
    }
  }

  if (route === 'sheets/v1/query' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as {
      workspaceId?: string;
      workbookId?: string;
      sheetName?: string;
      mode?: 'range' | 'search' | 'history' | 'xlsx_contract';
      range?: string;
      search?: string;
      filters?: SheetFilterPredicate[];
      limit?: number;
      offset?: number;
    } | null;
    if (!body || !body.workspaceId || !body.workbookId) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'workspaceId and workbookId are required.' }, 400, origin);
    }
    const workspaceId = String(body.workspaceId).trim();
    const workbookId = String(body.workbookId).trim();
    const authz = await authorizeSheetApiCaller({
      requiredScope: 'sheets:read',
      workspaceId,
      workbookId,
      actionName: 'sheets.v1.query',
    });
    if (!authz.ok) return jsonResponse({ ok: false, code: authz.code, error: authz.error }, authz.status, origin);
    const rl = checkScopedRateLimit({ key: `sheets:v1:${authz.actor}`, maxRequests: 90, windowMs: 60_000 });
    if (!rl.allowed) return jsonResponse({ ok: false, code: 'RATE_LIMITED', error: 'Rate limit exceeded.' }, 429, origin);

    const repoRes = getDurableSheetRepo();
    if (!repoRes.ok || !repoRes.repo) return failDurableRepoResponse(repoRes);

    const wb = await repoRes.repo.getWorkbook(workspaceId, workbookId);
    if (!wb) return jsonResponse({ ok: false, code: 'WORKBOOK_NOT_FOUND', error: 'Workbook not found in workspace.' }, 404, origin);

    const mode = body.mode || 'range';
    if (mode === 'history') {
      return jsonResponse(
        { ok: true, apiVersion: 'v1', persistenceMode: repoRes.mode, workbookId, revision: wb.revision, history: wb.history },
        200,
        origin
      );
    }
    if (mode === 'xlsx_contract') {
      return jsonResponse({ ok: true, contract: buildXlsxRoundtripContract(wb) }, 200, origin);
    }
    const sheetName = String(body.sheetName || wb.sheets[0]?.sheetName || '');
    if (mode === 'search') {
      const sheet = wb.sheets.find((s) => s.sheetName === sheetName);
      if (!sheet) return jsonResponse({ ok: false, code: 'WORKSHEET_NOT_FOUND', error: `Worksheet '${sheetName}' not found.` }, 404, origin);
      const res = searchAndFilterSheet({
        sheet,
        search: body.search,
        filters: body.filters,
        limit: body.limit,
        offset: body.offset,
      });
      return jsonResponse(
        { ok: true, apiVersion: 'v1', persistenceMode: repoRes.mode, workbookId, sheetName, revision: wb.revision, ...res },
        200,
        origin
      );
    }
    const rangeRes = await repoRes.repo.readRange({
      workspaceId,
      workbookId,
      sheetName,
      range: body.range,
    });
    if (!rangeRes.ok) return jsonResponse({ ok: false, code: rangeRes.code, error: rangeRes.error }, rangeRes.status, origin);
    return jsonResponse({ apiVersion: 'v1', persistenceMode: repoRes.mode, workbookId, sheetName, ...rangeRes }, 200, origin);
  }

  if (route === 'sheets/v1/mutate' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as {
      workspaceId?: string;
      workbookId?: string;
      expectedRevision?: number;
      idempotencyKey?: string;
      operations?: SheetBatchOperation[];
      op?: 'write_range' | 'append_rows' | 'update_range';
      sheetName?: string;
      range?: string;
      values?: Array<Array<string | number | boolean | null>>;
    } | null;
    if (!body || !body.workspaceId || !body.workbookId || typeof body.expectedRevision !== 'number') {
      return jsonResponse(
        { ok: false, code: 'VALIDATION_ERROR', error: 'workspaceId, workbookId, and numeric expectedRevision are required.' },
        400,
        origin
      );
    }
    const workspaceId = String(body.workspaceId).trim();
    const workbookId = String(body.workbookId).trim();
    const authz = await authorizeSheetApiCaller({
      requiredScope: 'sheets:write',
      workspaceId,
      workbookId,
      actionName: 'sheets.v1.mutate',
    });
    if (!authz.ok) return jsonResponse({ ok: false, code: authz.code, error: authz.error }, authz.status, origin);
    const rl = checkScopedRateLimit({ key: `sheets:v1:write:${authz.actor}`, maxRequests: 40, windowMs: 60_000 });
    if (!rl.allowed) return jsonResponse({ ok: false, code: 'RATE_LIMITED', error: 'Write rate limit exceeded.' }, 429, origin);

    const repoRes = getDurableSheetRepo();
    if (!repoRes.ok || !repoRes.repo) return failDurableRepoResponse(repoRes);

    const operations: SheetBatchOperation[] = Array.isArray(body.operations) && body.operations.length > 0
      ? body.operations
      : body.op && body.sheetName && Array.isArray(body.values)
        ? [{ op: body.op, sheetName: body.sheetName, range: body.range, values: body.values }]
        : [];
    const receipt = await repoRes.repo.executeBatch({
      workspaceId,
      workbookId,
      expectedRevision: body.expectedRevision,
      operations,
      actor: authz.actor,
      appId: authz.appId,
      idempotencyKey: body.idempotencyKey,
    });
    runtimeEcosystemEventBus.recordAudit({
      action: 'sheets.v1.mutate',
      actor: authz.actor,
      appId: authz.appId,
      workspaceId,
      outcome: receipt.ok ? 'allow' : 'deny',
      reason: receipt.ok
        ? `rev=${receipt.revision}:cells=${receipt.changedCellsCount}:replay=${receipt.idempotentReplay}`
        : receipt.code,
    });
    if (!receipt.ok) {
      return jsonResponse(
        { ok: false, code: receipt.code, error: receipt.error, currentRevision: receipt.currentRevision },
        receipt.status,
        origin
      );
    }
    return jsonResponse({ apiVersion: 'v1', persistenceMode: repoRes.mode, ...receipt }, 200, origin);
  }

  if (route === 'sheets/v1/csv' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as {
      action?: 'export' | 'import_preview' | 'import_commit';
      workspaceId?: string;
      workbookId?: string;
      sheetName?: string;
      csvText?: string;
      expectedRevision?: number;
      idempotencyKey?: string;
    } | null;
    if (!body || !body.workspaceId || !body.workbookId || !body.sheetName) {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'workspaceId, workbookId, and sheetName are required.' }, 400, origin);
    }
    const action = body.action || 'export';
    const workspaceId = String(body.workspaceId).trim();
    const workbookId = String(body.workbookId).trim();
    const requiredScope: EcosystemPermissionScope = action === 'import_commit' ? 'sheets:write' : 'sheets:read';
    const authz = await authorizeSheetApiCaller({
      requiredScope,
      workspaceId,
      workbookId,
      actionName: `sheets.v1.csv.${action}`,
    });
    if (!authz.ok) return jsonResponse({ ok: false, code: authz.code, error: authz.error }, authz.status, origin);

    const repoRes = getDurableSheetRepo();
    if (!repoRes.ok || !repoRes.repo) return failDurableRepoResponse(repoRes);

    const wb = await repoRes.repo.getWorkbook(workspaceId, workbookId);
    if (!wb) return jsonResponse({ ok: false, code: 'WORKBOOK_NOT_FOUND', error: 'Workbook not found in workspace.' }, 404, origin);
    const sheet = wb.sheets.find((s) => s.sheetName === body.sheetName);
    if (!sheet) return jsonResponse({ ok: false, code: 'WORKSHEET_NOT_FOUND', error: `Worksheet '${body.sheetName}' not found.` }, 404, origin);

    if (action === 'export') {
      return jsonResponse(
        {
          ok: true,
          apiVersion: 'v1',
          persistenceMode: repoRes.mode,
          workbookId,
          sheetName: sheet.sheetName,
          revision: wb.revision,
          formulaInjectionProtected: true,
          csv: exportSheetToSafeCsv(sheet, true),
        },
        200,
        origin
      );
    }
    const parsed = parseRfc4180Csv(String(body.csvText || ''));
    if (!parsed.ok) return jsonResponse({ ok: false, code: 'CSV_INVALID', error: parsed.error }, 400, origin);
    if (action === 'import_preview') {
      return jsonResponse(
        {
          ok: true,
          apiVersion: 'v1',
          dryRun: true,
          headers: parsed.headers,
          rowCount: parsed.rows.length,
          previewRows: parsed.rows.slice(0, 10),
        },
        200,
        origin
      );
    }
    const receipt = await repoRes.repo.executeBatch({
      workspaceId,
      workbookId,
      expectedRevision: typeof body.expectedRevision === 'number' ? body.expectedRevision : -1,
      operations: [{ op: 'append_rows', sheetName: sheet.sheetName, values: parsed.rows }],
      actor: authz.actor,
      appId: authz.appId,
      idempotencyKey: body.idempotencyKey,
      operationLabel: 'csv_import',
    });
    if (!receipt.ok) {
      return jsonResponse({ ok: false, code: receipt.code, error: receipt.error, currentRevision: receipt.currentRevision }, receipt.status, origin);
    }
    return jsonResponse({ apiVersion: 'v1', persistenceMode: repoRes.mode, ...receipt }, 200, origin);
  }

  if (route === 'sheets/v1/sync-preview' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as {
      workspaceId?: string;
      workbookId?: string;
      sheetName?: string;
      keyColumn?: string;
      sourceSystem?: 'google_sheets' | 'socivi' | 'external_api';
      incomingRows?: Array<Record<string, unknown>>;
      policy?: SheetSyncConflictPolicy['mode'];
    } | null;
    if (!body || !body.workspaceId || !body.workbookId || !body.sheetName || !body.keyColumn) {
      return jsonResponse(
        { ok: false, code: 'VALIDATION_ERROR', error: 'workspaceId, workbookId, sheetName, and keyColumn are required.' },
        400,
        origin
      );
    }
    const workspaceId = String(body.workspaceId).trim();
    const workbookId = String(body.workbookId).trim();
    const authz = await authorizeSheetApiCaller({
      requiredScope: 'sheets:read',
      workspaceId,
      workbookId,
      actionName: 'sheets.v1.sync_preview',
    });
    if (!authz.ok) return jsonResponse({ ok: false, code: authz.code, error: authz.error }, authz.status, origin);

    const repoRes = getDurableSheetRepo();
    if (!repoRes.ok || !repoRes.repo) return failDurableRepoResponse(repoRes);

    const wb = await repoRes.repo.getWorkbook(workspaceId, workbookId);
    if (!wb) return jsonResponse({ ok: false, code: 'WORKBOOK_NOT_FOUND', error: 'Workbook not found in workspace.' }, 404, origin);
    const sheet = wb.sheets.find((s) => s.sheetName === body.sheetName);
    if (!sheet) return jsonResponse({ ok: false, code: 'WORKSHEET_NOT_FOUND', error: `Worksheet '${body.sheetName}' not found.` }, 404, origin);

    const planned = planControlledTwoWaySync({
      workbookId,
      sheet,
      keyColumn: body.keyColumn,
      sourceSystem: body.sourceSystem || 'google_sheets',
      incomingRows: Array.isArray(body.incomingRows) ? body.incomingRows : [],
      policy: body.policy,
    });
    if (!planned.ok) return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: planned.error }, 400, origin);
    runtimeEcosystemEventBus.recordAudit({
      action: 'sheets.v1.sync_preview',
      actor: authz.actor,
      appId: authz.appId,
      workspaceId,
      outcome: 'dry_run',
      reason: `added=${planned.plan.added.length},updated=${planned.plan.updated.length},conflicts=${planned.plan.conflictCount}`,
    });
    return jsonResponse({ ok: true, apiVersion: 'v1', persistenceMode: repoRes.mode, plan: planned.plan }, 200, origin);
  }

  if (route === 'connect/socivi/schema' && request.method === 'GET') {
    const reqUrl = new URL(request.url);
    const workspaceId = String(reqUrl.searchParams.get('workspaceId') || 'ws_socivi').trim();
    const authz = await authorizeSheetApiCaller({
      requiredScope: 'sheets:read',
      workspaceId,
      workbookId: 'wb_socivi_master_v1',
      actionName: 'connect.socivi.schema',
    });
    if (!authz.ok) return jsonResponse({ ok: false, code: authz.code, error: authz.error }, authz.status, origin, 'GET, OPTIONS');
    const repoRes = getDurableSheetRepo();
    const wb = repoRes.ok && repoRes.repo
      ? await repoRes.repo.getWorkbook(workspaceId, 'wb_socivi_master_v1').catch(() => null)
      : null;
    const fanpages = wb?.sheets.find((s) => s.sheetName === 'Fanpages')?.rows || [];
    const publishHistory = wb?.sheets.find((s) => s.sheetName === 'Publish_History')?.rows || [];
    return jsonResponse(
      {
        ok: true,
        apiVersion: SOCIVI_API_VERSION,
        sourceModeSupported: ['vinasheet', 'google_sheets', 'parallel'],
        autoPublishAllowed: SOCIVI_AUTO_PUBLISH_ALLOWED,
        persistenceMode: repoRes.mode,
        workbookId: 'wb_socivi_master_v1',
        workbookRevision: wb?.revision ?? 0,
        schemaFields: SOCIVI_MASTER_SCHEMA_FIELDS,
        fanpagesCount: fanpages.length,
        publishHistoryCount: publishHistory.length,
        status: 'CONTRACT_VERIFIED',
        noteVi: 'Hỗ trợ song song Google Sheets và VinaSheet. Không bắt buộc chuyển đổi dữ liệu; không tự đăng bài thật.',
        noteEn: 'Parallel Google Sheets and VinaSheet support. No forced migration; auto-publishing is strictly disabled.',
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  if (route === 'connect/socivi/sync-preview' && request.method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as {
      workspaceId?: string;
      sourceMode?: SociviSourceMode;
      autoPublish?: boolean;
      vinasheetRows?: SociviMasterDataRow[];
      googleSheetsRows?: SociviMasterDataRow[];
      checkTransition?: { currentStatus: string; nextStatus: string; overrideReason?: string };
    };
    const workspaceId = String(body.workspaceId || 'ws_socivi').trim();
    const authz = await authorizeSheetApiCaller({
      requiredScope: 'sheets:read',
      workspaceId,
      workbookId: 'wb_socivi_master_v1',
      actionName: 'connect.socivi.sync_preview',
    });
    if (!authz.ok) return jsonResponse({ ok: false, code: authz.code, error: authz.error }, authz.status, origin);
    if (body.autoPublish === true) {
      runtimeEcosystemEventBus.recordAudit({
        action: 'connect.socivi.auto_publish',
        actor: authz.actor,
        appId: 'socivi',
        workspaceId,
        outcome: 'deny',
        reason: 'AUTO_PUBLISH_DISABLED',
      });
      return jsonResponse(
        {
          ok: false,
          code: 'AUTO_PUBLISH_DISABLED',
          error: 'Live auto-publishing to social media is strictly locked OFF.',
        },
        403,
        origin
      );
    }
    const preview = buildSociviCoexistencePreview({
      sourceMode: body.sourceMode === 'vinasheet' || body.sourceMode === 'google_sheets' ? body.sourceMode : 'parallel',
      vinasheetRows: Array.isArray(body.vinasheetRows) ? body.vinasheetRows : [],
      googleSheetsRows: Array.isArray(body.googleSheetsRows) ? body.googleSheetsRows : [],
    });
    const transitionGuard = body.checkTransition
      ? guardSociviDuplicatePublish(
          body.checkTransition.currentStatus,
          body.checkTransition.nextStatus,
          body.checkTransition.overrideReason
        )
      : undefined;
    runtimeEcosystemEventBus.recordAudit({
      action: 'connect.socivi.sync_preview',
      actor: authz.actor,
      appId: 'socivi',
      workspaceId,
      outcome: 'dry_run',
      reason: `mode=${preview.sourceMode}:mismatches=${preview.mismatches.length}`,
    });
    return jsonResponse({ ok: true, preview, ...(transitionGuard ? { transitionGuard } : {}) }, 200, origin);
  }

  // ---- V4.9.2–V4.9.4 Controlled SOCIVI Sync Apply, VinaDrive/VinaDocs V1, and TIM Tech Hub V1 ----
  if (route === 'connect/socivi/sync-apply' && request.method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as {
      workspaceId?: string;
      workbookId?: string;
      sheetName?: string;
      expectedRevision?: number;
      idempotencyKey?: string;
      dryRun?: boolean;
      autoPublish?: boolean;
      overrideReason?: string;
      incomingRows?: SociviMasterDataRow[];
    };
    const workspaceId = String(body.workspaceId || 'ws_socivi').trim();
    const workbookId = String(body.workbookId || 'wb_socivi_master_v1').trim();
    const dryRun = body.dryRun !== false; // Strict safe default: dryRun = true
    const authz = await authorizeSheetApiCaller({
      requiredScope: dryRun ? 'sheets:read' : 'sheets:write',
      workspaceId,
      workbookId,
      actionName: 'connect.socivi.sync_apply',
    });
    if (!authz.ok) return jsonResponse({ ok: false, code: authz.code, error: authz.error }, authz.status, origin);
    if (body.autoPublish === true) {
      runtimeEcosystemEventBus.recordAudit({
        action: 'connect.socivi.auto_publish',
        actor: authz.actor,
        appId: 'socivi',
        workspaceId,
        outcome: 'deny',
        reason: 'AUTO_PUBLISH_DISABLED',
      });
      return jsonResponse(
        {
          ok: false,
          code: 'AUTO_PUBLISH_DISABLED',
          error: 'Live auto-publishing to social media is strictly locked OFF.',
        },
        403,
        origin
      );
    }

    const repoRes = getDurableSheetRepo();
    if (!repoRes.ok || !repoRes.repo) return failDurableRepoResponse(repoRes);

    const wb = await repoRes.repo.getWorkbook(workspaceId, workbookId);
    if (!wb) return jsonResponse({ ok: false, code: 'WORKBOOK_NOT_FOUND', error: 'Workbook not found in workspace.' }, 404, origin);
    const sheetName = String(body.sheetName || 'Content_Master').trim();
    const sheet = wb.sheets.find((s) => s.sheetName === sheetName);
    if (!sheet) return jsonResponse({ ok: false, code: 'WORKSHEET_NOT_FOUND', error: `Worksheet '${sheetName}' not found.` }, 404, origin);

    const batch = buildControlledSociviSyncBatch({
      sheetName,
      headers: sheet.headers,
      existingRows: sheet.rows,
      incomingRows: Array.isArray(body.incomingRows) ? body.incomingRows : [],
      overrideReason: body.overrideReason,
    });

    if (dryRun) {
      runtimeEcosystemEventBus.recordAudit({
        action: 'connect.socivi.sync_apply',
        actor: authz.actor,
        appId: 'socivi',
        workspaceId,
        outcome: 'dry_run',
        reason: `add=${batch.addedPostIds.length},upd=${batch.updatedPostIds.length},blocked=${batch.blockedPublishedTransitions.length}`,
      });
      return jsonResponse(
        {
          ok: batch.ok,
          apiVersion: SOCIVI_API_VERSION,
          dryRun: true,
          persistenceMode: repoRes.mode,
          workbookRevision: wb.revision,
          autoPublishAllowed: SOCIVI_AUTO_PUBLISH_ALLOWED,
          batch,
        },
        batch.ok ? 200 : 409,
        origin
      );
    }

    if (!batch.ok) {
      return jsonResponse(
        {
          ok: false,
          code: batch.blockedPublishedTransitions.length > 0 ? 'DUPLICATE_PUBLISH_BLOCKED' : 'VALIDATION_ERROR',
          batch,
        },
        batch.blockedPublishedTransitions.length > 0 ? 409 : 400,
        origin
      );
    }
    if (typeof body.expectedRevision !== 'number') {
      return jsonResponse(
        { ok: false, code: 'VALIDATION_ERROR', error: 'Numeric expectedRevision is required when dryRun is false.' },
        400,
        origin
      );
    }
    if (batch.operations.length === 0) {
      return jsonResponse(
        {
          ok: true,
          apiVersion: SOCIVI_API_VERSION,
          dryRun: false,
          persistenceMode: repoRes.mode,
          autoPublishAllowed: SOCIVI_AUTO_PUBLISH_ALLOWED,
          revision: wb.revision,
          changedCellsCount: 0,
          idempotentReplay: false,
          batch,
        },
        200,
        origin
      );
    }

    const receipt = await repoRes.repo.executeBatch({
      workspaceId,
      workbookId,
      expectedRevision: body.expectedRevision,
      operations: batch.operations,
      actor: authz.actor,
      appId: authz.appId ?? 'socivi',
      idempotencyKey: body.idempotencyKey,
      operationLabel: 'batch',
    });
    runtimeEcosystemEventBus.recordAudit({
      action: 'connect.socivi.sync_apply',
      actor: authz.actor,
      appId: 'socivi',
      workspaceId,
      outcome: receipt.ok ? 'allow' : 'deny',
      reason: receipt.ok
        ? `rev=${receipt.revision}:add=${batch.addedPostIds.length}:upd=${batch.updatedPostIds.length}`
        : receipt.code,
    });
    if (!receipt.ok) {
      return jsonResponse(
        { ok: false, code: receipt.code, error: receipt.error, currentRevision: receipt.currentRevision },
        receipt.status,
        origin
      );
    }
    return jsonResponse(
      {
        apiVersion: SOCIVI_API_VERSION,
        dryRun: false,
        persistenceMode: repoRes.mode,
        autoPublishAllowed: SOCIVI_AUTO_PUBLISH_ALLOWED,
        ...receipt,
        batch,
      },
      200,
      origin
    );
  }

  if (route === 'connect/drive-docs/v1' && (request.method === 'GET' || request.method === 'POST')) {
    const reqUrl = new URL(request.url);
    const body = request.method === 'POST'
      ? ((await request.json().catch(() => ({}))) as {
          action?: string;
          workspaceId?: string;
          kind?: 'drive_file' | 'vinadoc';
          resourceId?: string;
          allowedAppId?: TimEcosystemAppId;
          accessLevel?: 'read' | 'comment';
          ttlHours?: number;
        })
      : null;
    const workspaceId = String(body?.workspaceId || reqUrl.searchParams.get('workspaceId') || 'default').trim();
    const authz = await authorizeSheetApiCaller({
      requiredScope: 'drive:read',
      workspaceId,
      actionName: 'connect.drive_docs.v1',
    });
    if (!authz.ok) {
      return jsonResponse({ ok: false, code: authz.code, error: authz.error }, authz.status, origin, 'GET, POST, OPTIONS');
    }

    if (request.method === 'POST' && body?.action === 'create_ref') {
      const resourceId = String(body.resourceId || '').trim();
      const allowedAppId = String(body.allowedAppId || '').trim() as TimEcosystemAppId;
      if (!resourceId || !allowedAppId || !TIM_ECOSYSTEM_APPS.some((a) => a.id === allowedAppId)) {
        return jsonResponse(
          { ok: false, code: 'VALIDATION_ERROR', error: 'Valid resourceId and allowedAppId are required.' },
          400,
          origin,
          'GET, POST, OPTIONS'
        );
      }
      const ref = issueDriveOrDocReference({
        kind: body.kind === 'vinadoc' ? 'vinadoc' : 'drive_file',
        resourceId,
        workspaceId,
        allowedAppId,
        accessLevel: body.accessLevel === 'comment' ? 'comment' : 'read',
        createdByUid: authz.actor,
        ttlHours: body.ttlHours,
      });
      runtimeEcosystemEventBus.recordAudit({
        action: 'connect.drive_docs.create_ref',
        actor: authz.actor,
        appId: allowedAppId,
        workspaceId,
        outcome: 'allow',
        reason: `${ref.kind}:${ref.resourceId}`,
      });
      return jsonResponse({ ok: true, apiVersion: 'v1', reference: ref }, 200, origin, 'GET, POST, OPTIONS');
    }

    const driveDocs = buildDriveDocsConnectSummary(activeEnv);
    const audits = runtimeEcosystemEventBus
      .getRecentAudits(30)
      .filter((a) => a.action.includes('drive') || a.action.includes('storage'));
    return jsonResponse(
      {
        ok: true,
        apiVersion: 'v1',
        workspaceId,
        ...driveDocs,
        recentAudits: audits.slice(0, 15),
      },
      200,
      origin,
      'GET, POST, OPTIONS'
    );
  }

  if (route === 'connect/tim-hub/v1' && request.method === 'GET') {
    const reqUrl = new URL(request.url);
    const workspaceId = String(reqUrl.searchParams.get('workspaceId') || 'default').trim();
    const authz = await authorizeSheetApiCaller({
      requiredScope: 'projects:read',
      workspaceId,
      actionName: 'connect.tim_hub.v1',
    });
    if (!authz.ok) {
      return jsonResponse({ ok: false, code: authz.code, error: authz.error }, authz.status, origin, 'GET, OPTIONS');
    }
    const timHub = buildTimTechHubIntegrationSummary(activeEnv);
    const audits = runtimeEcosystemEventBus
      .getRecentAudits(30)
      .filter((a) => a.appId === 'tim_tech_hub' || a.action.includes('tim_hub'));
    return jsonResponse(
      {
        ok: true,
        workspaceId,
        ...timHub,
        recentAudits: audits.slice(0, 15),
      },
      200,
      origin,
      'GET, OPTIONS'
    );
  }

  // ---- Dispatched AI Routes (28 Express-parity routes) ----
  const def = DISPATCHED_AI_ROUTE_MAP.get(route);
  if (!def) {
    return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: `Không tìm thấy endpoint /api/${route}.` }, 404, origin);
  }
  if (request.method !== def.method) {
    return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: `Phương thức ${request.method} không được hỗ trợ.` }, 405, origin);
  }

  // Authentication verification
  let actorUid = 'guest';
  const token = parseBearerToken(request.headers.get('authorization'));
  if (token) {
    const verified = await verifyFirebaseIdToken(token);
    if (!verified.ok) {
      emitSecurityAudit({
        action: `ai.${route}`,
        actorUid: 'unknown',
        resource: route,
        outcome: 'deny',
        reason: verified.reason,
      });
      return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: `Phiên đăng nhập không hợp lệ (${verified.reason}).` }, 401, origin);
    }
    actorUid = verified.user.uid;
  } else if (def.authPolicy === 'require_auth') {
    return jsonResponse({ ok: false, code: 'UNAUTHORIZED', error: 'Vui lòng đăng nhập để sử dụng tính năng AI này.' }, 401, origin);
  }

  // Rate limiting
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rl = await checkDistributedRateLimit(`ai:${route}:${actorUid !== 'guest' ? actorUid : ip}`, def.rateLimitPerMin, 60);
  if (!rl.allowed) {
    return jsonResponse({ ok: false, code: 'RATE_LIMITED', error: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít giây.' }, 429, origin);
  }

  // Payload parsing & validation
  const rawBodyText = await request.text();
  if (rawBodyText.length > 8 * 1024 * 1024) {
    return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Nội dung gửi lên vượt giới hạn 8MB.' }, 413, origin);
  }
  let body: Record<string, unknown> = {};
  if (rawBodyText.trim()) {
    try {
      body = JSON.parse(rawBodyText) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, code: 'VALIDATION_ERROR', error: 'Dữ liệu JSON không hợp lệ.' }, 400, origin);
    }
  }
  if (def.requiredAnyField && def.requiredAnyField.length > 0) {
    const hasValue = def.requiredAnyField.some((field) => {
      const val = body[field];
      if (Array.isArray(val)) return val.length > 0;
      if (typeof val === 'string') return val.trim().length > 0;
      return val !== undefined && val !== null;
    });
    if (!hasValue) {
      return jsonResponse(
        {
          ok: false,
          code: 'VALIDATION_ERROR',
          error: `Thiếu một trong các trường bắt buộc: ${def.requiredAnyField.join(', ')}.`,
        },
        400,
        origin
      );
    }
  }

  const mediaParts = def.multimodal ? collectMediaParts(body) : [];
  const hasGeminiKey = Boolean(String(process.env.GEMINI_API_KEY || '').trim());

  // Never fake OCR / Audio Diarization / ID extraction success when AI key is missing.
  if (!hasGeminiKey) {
    if (STRICT_MEDIA_CONFIG_REQUIRED_ROUTES.has(def.route) || (mediaParts.length > 0 && def.route === 'ai/meeting-minutes')) {
      return jsonResponse(
        {
          ok: false,
          processedByAi: false,
          fallback: false,
          code: 'CONFIG_REQUIRED',
          route: `/api/${def.route}`,
          error: def.fallbackSummaryVi,
          manualAlternativeVi: 'Bạn có thể dùng công cụ OCR/ghi chép cục bộ trong trình duyệt hoặc cấu hình GEMINI_API_KEY.',
        },
        503,
        origin
      );
    }
    if (def.route === 'ai/apex/translate') {
      return jsonResponse(buildLocalFallbackPayload(def, body), 503, origin);
    }
    return jsonResponse(buildLocalFallbackPayload(def, body), 200, origin);
  }

  // Build prompt WITHOUT truncating base64 binary strings into text!
  const sanitizedForPrompt = stripBase64FromPayload(body);
  const prompt = [
    `Bạn là trợ lý chuyên nghiệp của VinaOffice AI thực hiện tác vụ: ${def.systemGoalVi}.`,
    'Chỉ trả về JSON hợp lệ (không kèm markdown fence). Ngôn ngữ mặc định là Tiếng Việt chuẩn.',
    `Dữ liệu yêu cầu: ${JSON.stringify(sanitizedForPrompt).slice(0, 12_000)}`,
  ].join('\n');

  const result =
    mediaParts.length > 0
      ? await runMultimodalAiInteraction<Record<string, unknown>>({
          actorUid,
          tier: def.tier,
          prompt,
          mediaParts,
          timeoutMs: def.timeoutMs,
          resource: route,
        })
      : await runStructuredAiInteraction<Record<string, unknown>>({
          actorUid,
          tier: def.tier,
          prompt,
          timeoutMs: def.timeoutMs,
          resource: route,
        });

  if (!result.ok) {
    if (result.code === 'QUOTA_EXCEEDED') {
      return jsonResponse({ ok: false, code: result.code, error: result.message }, 429, origin);
    }
    if (STRICT_MEDIA_CONFIG_REQUIRED_ROUTES.has(def.route) || result.code === 'CONFIG_REQUIRED') {
      return jsonResponse(
        {
          ok: false,
          processedByAi: false,
          code: result.code,
          error: result.message,
          route: `/api/${def.route}`,
        },
        result.code === 'CONFIG_REQUIRED' ? 503 : 502,
        origin
      );
    }
    return jsonResponse(
      {
        ...buildLocalFallbackPayload(def, body),
        aiErrorCode: result.code,
        aiErrorMessage: result.message,
      },
      200,
      origin
    );
  }

  return jsonResponse(
    {
      ok: true,
      fallback: false,
      processedByAi: true,
      mode: 'live',
      route: `/api/${def.route}`,
      model: result.model || AI_MODEL_REGISTRY[def.tier],
      costSummary: getRecentAiCostSummary(),
      ...result.data,
    },
    200,
    origin
  );
}
