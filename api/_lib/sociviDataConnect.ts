/**
 * VinaOffice AI V4.9.1 — SOCIVI Integration Contracts (VinaSheet + Google Sheets Parallel)
 *
 * Pure Node 22/24 ESM compatible. Zero live outbound social media publishing!
 * Reuses conventions from src/utils/socialMasterData.ts without forcing migration
 * of any existing Google Sheets data.
 */

export type SociviPublishStatus =
  | 'DRAFT'
  | 'HOLD'
  | 'READY'
  | 'PUBLISHED'
  | 'PUBLISHED_HISTORY'
  | 'FAILED'
  | 'CANCELLED';

export type SociviSourceMode = 'vinasheet' | 'google_sheets' | 'parallel';

export interface SociviFanpageContract {
  fanpageId: string;
  pageName: string;
  platform: 'facebook' | 'instagram' | 'linkedin' | 'tiktok';
  handle: string;
  timezone: string;
  defaultApprovalRequired: boolean;
  status: 'CONTRACT_ONLY' | 'CONNECTED_READ_ONLY' | 'DISABLED';
  autoPublishAllowed: false;
}

export interface SociviPublishAttemptRecord {
  attemptId: string;
  postId: string;
  fanpageId: string;
  attemptedAtIso: string;
  result: 'simulated_dry_run' | 'recorded_external' | 'failed';
  errorCode?: string;
  errorDetail?: string;
  sourceSystem: 'vinasheet' | 'google_sheets';
}

export interface SociviMasterDataRow {
  postId: string;
  fanpageId: string;
  campaignId?: string;
  title: string;
  captionVi: string;
  captionEn?: string;
  mediaUrl1?: string;
  mediaUrl2?: string;
  mediaUrl3?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  timezone?: string;
  status: SociviPublishStatus | string;
  approval?: string;
  lastError?: string;
  publishedAt?: string;
}

export const SOCIVI_API_VERSION = 'v1' as const;
export const SOCIVI_AUTO_PUBLISH_ALLOWED = false as const;

export const SOCIVI_MASTER_SCHEMA_FIELDS: ReadonlyArray<{
  key: keyof SociviMasterDataRow;
  labelVi: string;
  labelEn: string;
  required: boolean;
}> = [
  { key: 'postId', labelVi: 'Mã bài đăng', labelEn: 'Post ID', required: true },
  { key: 'fanpageId', labelVi: 'Danh mục Fanpage', labelEn: 'Fanpage ID', required: true },
  { key: 'campaignId', labelVi: 'Chiến dịch', labelEn: 'Campaign ID', required: false },
  { key: 'title', labelVi: 'Tiêu đề nội dung', labelEn: 'Title', required: true },
  { key: 'captionVi', labelVi: 'Caption (VI)', labelEn: 'Caption (VI)', required: true },
  { key: 'captionEn', labelVi: 'Caption (EN)', labelEn: 'Caption (EN)', required: false },
  { key: 'mediaUrl1', labelVi: 'Liên kết ảnh #1 (4:5)', labelEn: 'Media URL #1 (4:5)', required: false },
  { key: 'mediaUrl2', labelVi: 'Liên kết ảnh #2 (1:1)', labelEn: 'Media URL #2 (1:1)', required: false },
  { key: 'mediaUrl3', labelVi: 'Liên kết ảnh #3 (1:1)', labelEn: 'Media URL #3 (1:1)', required: false },
  { key: 'scheduledDate', labelVi: 'Ngày đăng', labelEn: 'Scheduled Date', required: false },
  { key: 'scheduledTime', labelVi: 'Giờ đăng', labelEn: 'Scheduled Time', required: false },
  { key: 'timezone', labelVi: 'Múi giờ', labelEn: 'Timezone', required: false },
  { key: 'status', labelVi: 'Trạng thái xuất bản', labelEn: 'Publish Status', required: true },
  { key: 'approval', labelVi: 'Phê duyệt', labelEn: 'Approval', required: false },
  { key: 'lastError', labelVi: 'Kết quả / Lỗi xuất bản', labelEn: 'Publish Result / Error', required: false },
  { key: 'publishedAt', labelVi: 'Lịch sử đăng bài', labelEn: 'Published At', required: false },
];

export const VALID_SOCIVI_STATUSES: readonly SociviPublishStatus[] = [
  'DRAFT',
  'HOLD',
  'READY',
  'PUBLISHED',
  'PUBLISHED_HISTORY',
  'FAILED',
  'CANCELLED',
];

/** Validates media URL safely without fetching external hosts (prevents SSRF / javascript: / data:). */
export function validateSociviMediaUrl(rawUrl: string): {
  valid: boolean;
  verificationState: 'EMPTY' | 'UNVERIFIED' | 'BLOCKED';
  reason?: string;
} {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: true, verificationState: 'EMPTY' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, verificationState: 'BLOCKED', reason: 'INVALID_URL' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, verificationState: 'BLOCKED', reason: 'HTTPS_REQUIRED' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '169.254.169.254' ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return { valid: false, verificationState: 'BLOCKED', reason: 'PRIVATE_HOST_BLOCKED' };
  }
  return { valid: true, verificationState: 'UNVERIFIED' };
}

/** Prevents duplicate publishing when a row already carries PUBLISHED / PUBLISHED_HISTORY. */
export function guardSociviDuplicatePublish(
  currentStatusRaw: string,
  nextStatusRaw: string,
  overrideReason?: string
): { allowed: boolean; requiresOverride: boolean; reason: string } {
  const current = String(currentStatusRaw || '').trim().toUpperCase();
  const next = String(nextStatusRaw || '').trim().toUpperCase();
  if ((current === 'PUBLISHED' || current === 'PUBLISHED_HISTORY') && next === 'READY') {
    if (overrideReason && overrideReason.trim().length >= 8) {
      return {
        allowed: true,
        requiresOverride: true,
        reason: `MANUAL_OVERRIDE:${overrideReason.trim().slice(0, 120)}`,
      };
    }
    return {
      allowed: false,
      requiresOverride: true,
      reason: `DUPLICATE_PUBLISH_BLOCKED:${current}->READY`,
    };
  }
  return { allowed: true, requiresOverride: false, reason: 'OK' };
}

export interface SociviValidationIssue {
  postId: string;
  field: string;
  severity: 'error' | 'warning';
  code: string;
  messageVi: string;
}

export function validateSociviRows(rows: readonly SociviMasterDataRow[]): {
  ok: boolean;
  validCount: number;
  errorCount: number;
  warningCount: number;
  duplicatePostIds: string[];
  issues: SociviValidationIssue[];
} {
  const issues: SociviValidationIssue[] = [];
  const counts = new Map<string, number>();
  for (const r of rows) {
    const id = String(r.postId || '').trim();
    if (id) counts.set(id, (counts.get(id) || 0) + 1);
  }
  const duplicatePostIds = Array.from(counts.entries())
    .filter(([, c]) => c > 1)
    .map(([id]) => id);
  const dupSet = new Set(duplicatePostIds);

  let validCount = 0;
  for (const r of rows) {
    const id = String(r.postId || '').trim() || '(missing_postId)';
    let rowHasError = false;
    if (!String(r.postId || '').trim()) {
      rowHasError = true;
      issues.push({ postId: id, field: 'postId', severity: 'error', code: 'MISSING_POST_ID', messageVi: 'Thiếu mã bài đăng (postId).' });
    } else if (dupSet.has(id)) {
      rowHasError = true;
      issues.push({ postId: id, field: 'postId', severity: 'error', code: 'DUPLICATE_POST_ID', messageVi: `Trùng mã bài đăng '${id}'.` });
    }
    if (!String(r.fanpageId || '').trim()) {
      rowHasError = true;
      issues.push({ postId: id, field: 'fanpageId', severity: 'error', code: 'MISSING_FANPAGE', messageVi: 'Thiếu mã Fanpage.' });
    }
    if (!String(r.captionVi || '').trim()) {
      rowHasError = true;
      issues.push({ postId: id, field: 'captionVi', severity: 'error', code: 'MISSING_CAPTION', messageVi: 'Thiếu nội dung Caption (VI).' });
    }
    const statusNorm = String(r.status || '').trim().toUpperCase();
    if (!VALID_SOCIVI_STATUSES.includes(statusNorm as SociviPublishStatus)) {
      rowHasError = true;
      issues.push({ postId: id, field: 'status', severity: 'error', code: 'INVALID_STATUS', messageVi: `Trạng thái '${r.status}' không hợp lệ.` });
    }
    for (const key of ['mediaUrl1', 'mediaUrl2', 'mediaUrl3'] as const) {
      const urlVal = r[key];
      if (!urlVal) continue;
      const check = validateSociviMediaUrl(urlVal);
      if (!check.valid) {
        rowHasError = true;
        issues.push({ postId: id, field: key, severity: 'error', code: check.reason || 'BAD_MEDIA_URL', messageVi: `${key} không an toàn (${check.reason}).` });
      } else if (check.verificationState === 'UNVERIFIED') {
        issues.push({ postId: id, field: key, severity: 'warning', code: 'MEDIA_UNVERIFIED', messageVi: `${key} chưa kiểm tra trực tuyến (UNVERIFIED).` });
      }
    }
    if (!rowHasError) validCount += 1;
  }

  return {
    ok: issues.every((i) => i.severity !== 'error'),
    validCount,
    errorCount: issues.filter((i) => i.severity === 'error').length,
    warningCount: issues.filter((i) => i.severity === 'warning').length,
    duplicatePostIds,
    issues,
  };
}

export function buildSociviCoexistencePreview(params: {
  sourceMode: SociviSourceMode;
  vinasheetRows: readonly SociviMasterDataRow[];
  googleSheetsRows: readonly SociviMasterDataRow[];
}): {
  apiVersion: 'v1';
  sourceMode: SociviSourceMode;
  autoPublishAllowed: false;
  vinasheetValidation: ReturnType<typeof validateSociviRows>;
  googleSheetsValidation: ReturnType<typeof validateSociviRows>;
  onlyInVinaSheet: string[];
  onlyInGoogleSheets: string[];
  matchedPostIds: string[];
  mismatches: Array<{ postId: string; fields: string[] }>;
  safetyNoticeVi: string;
  safetyNoticeEn: string;
} {
  const vsMap = new Map<string, SociviMasterDataRow>();
  for (const r of params.vinasheetRows) {
    const key = String(r.postId || '').trim();
    if (key) vsMap.set(key, r);
  }
  const gsMap = new Map<string, SociviMasterDataRow>();
  for (const r of params.googleSheetsRows) {
    const key = String(r.postId || '').trim();
    if (key) gsMap.set(key, r);
  }

  const onlyInVinaSheet: string[] = [];
  const onlyInGoogleSheets: string[] = [];
  const matchedPostIds: string[] = [];
  const mismatches: Array<{ postId: string; fields: string[] }> = [];
  const checkKeys: Array<keyof SociviMasterDataRow> = ['fanpageId', 'title', 'captionVi', 'scheduledDate', 'scheduledTime', 'status'];

  for (const [id, vs] of vsMap.entries()) {
    const gs = gsMap.get(id);
    if (!gs) {
      onlyInVinaSheet.push(id);
      continue;
    }
    matchedPostIds.push(id);
    const diffFields = checkKeys.filter((k) => String(vs[k] ?? '') !== String(gs[k] ?? ''));
    if (diffFields.length > 0) mismatches.push({ postId: id, fields: diffFields });
  }
  for (const id of gsMap.keys()) {
    if (!vsMap.has(id)) onlyInGoogleSheets.push(id);
  }

  return {
    apiVersion: SOCIVI_API_VERSION,
    sourceMode: params.sourceMode,
    autoPublishAllowed: SOCIVI_AUTO_PUBLISH_ALLOWED,
    vinasheetValidation: validateSociviRows(params.vinasheetRows),
    googleSheetsValidation: validateSociviRows(params.googleSheetsRows),
    onlyInVinaSheet,
    onlyInGoogleSheets,
    matchedPostIds,
    mismatches,
    safetyNoticeVi: 'Chế độ song song Google Sheets & VinaSheet (chỉ xem trước Diff). Tự động đăng bài thật luôn bị khóa OFF.',
    safetyNoticeEn: 'Parallel Google Sheets & VinaSheet mode (dry-run diff only). Live auto-publishing is strictly locked OFF.',
  };
}

export interface ControlledSociviSyncBatchResult {
  ok: boolean;
  autoPublishAllowed: false;
  headers: string[];
  operations: Array<{
    op: 'append_rows' | 'update_range';
    sheetName: string;
    range?: string;
    values: Array<Array<string | number | boolean | null>>;
  }>;
  addedPostIds: string[];
  updatedPostIds: string[];
  skippedDuplicates: string[];
  blockedPublishedTransitions: Array<{ postId: string; currentStatus: string; nextStatus: string; reason: string }>;
  validationErrorCount: number;
  issues: SociviValidationIssue[];
}

function indexToColLettersLocal(colIdx: number): string {
  let n = colIdx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/**
 * Builds controlled, idempotent batch operations for syncing SOCIVI rows into the
 * canonical VinaSheet workbook without risking duplicate publishing.
 */
export function buildControlledSociviSyncBatch(params: {
  sheetName: string;
  headers: readonly string[];
  existingRows: ReadonlyArray<ReadonlyArray<string | number | boolean | null>>;
  incomingRows: readonly SociviMasterDataRow[];
  overrideReason?: string;
  maxRows?: number;
}): ControlledSociviSyncBatchResult {
  const headers = params.headers.map((h) => String(h || '').trim());
  const postIdIdx = headers.findIndex((h) => h.toLowerCase() === 'postid');
  const statusIdx = headers.findIndex((h) => h.toLowerCase() === 'status');
  const validation = validateSociviRows(params.incomingRows);
  const maxRows = Math.min(200, Math.max(1, params.maxRows ?? 100));

  const existingByPostId = new Map<string, { rowNumber: number; row: ReadonlyArray<string | number | boolean | null> }>();
  if (postIdIdx >= 0) {
    params.existingRows.forEach((row, idx) => {
      const id = String(row[postIdIdx] ?? '').trim();
      if (id) existingByPostId.set(id, { rowNumber: idx + 2, row }); // 1-indexed + header row
    });
  }

  const operations: ControlledSociviSyncBatchResult['operations'] = [];
  const addedPostIds: string[] = [];
  const updatedPostIds: string[] = [];
  const skippedDuplicates: string[] = [];
  const blockedPublishedTransitions: ControlledSociviSyncBatchResult['blockedPublishedTransitions'] = [];
  const seenIncoming = new Set<string>();
  const appendValues: Array<Array<string | number | boolean | null>> = [];

  for (const incoming of params.incomingRows.slice(0, maxRows)) {
    const postId = String(incoming.postId || '').trim();
    if (!postId) continue;
    if (seenIncoming.has(postId)) {
      skippedDuplicates.push(postId);
      continue;
    }
    seenIncoming.add(postId);

    const rowMap = incoming as unknown as Record<string, unknown>;
    const normalizedRow = headers.map((h) => {
      const matchKey = Object.keys(rowMap).find((k) => k.toLowerCase() === h.toLowerCase());
      const v = matchKey ? rowMap[matchKey] : undefined;
      if (v === undefined || v === null) return '';
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v;
      return String(v);
    });

    const existing = existingByPostId.get(postId);
    if (!existing) {
      appendValues.push(normalizedRow);
      addedPostIds.push(postId);
      continue;
    }

    const currentStatus = statusIdx >= 0 ? String(existing.row[statusIdx] ?? '') : '';
    const nextStatus = String(incoming.status ?? '');
    const guard = guardSociviDuplicatePublish(currentStatus, nextStatus, params.overrideReason);
    if (!guard.allowed) {
      blockedPublishedTransitions.push({
        postId,
        currentStatus: currentStatus.toUpperCase(),
        nextStatus: nextStatus.toUpperCase(),
        reason: guard.reason,
      });
      continue;
    }

    const changed = normalizedRow.some((val, i) => String(val ?? '') !== String(existing.row[i] ?? ''));
    if (!changed) continue;

    const endCol = indexToColLettersLocal(Math.max(0, headers.length - 1));
    operations.push({
      op: 'update_range',
      sheetName: params.sheetName,
      range: `A${existing.rowNumber}:${endCol}${existing.rowNumber}`,
      values: [normalizedRow],
    });
    updatedPostIds.push(postId);
  }

  if (appendValues.length > 0) {
    operations.push({
      op: 'append_rows',
      sheetName: params.sheetName,
      values: appendValues,
    });
  }

  return {
    ok: validation.errorCount === 0 && blockedPublishedTransitions.length === 0,
    autoPublishAllowed: SOCIVI_AUTO_PUBLISH_ALLOWED,
    headers,
    operations,
    addedPostIds,
    updatedPostIds,
    skippedDuplicates,
    blockedPublishedTransitions,
    validationErrorCount: validation.errorCount,
    issues: validation.issues,
  };
}

