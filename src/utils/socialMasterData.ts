import type { ExcelSheet } from '../types';
import { colIndexToLetter } from './safeXlsxAdapter';

export const DEFAULT_SOCIAL_TIMEZONE = 'Asia/Ho_Chi_Minh';

export type SocialPostStatus =
  | 'DRAFT'
  | 'HOLD'
  | 'READY'
  | 'PUBLISHED'
  | 'PUBLISHED_HISTORY'
  | 'FAILED'
  | 'CANCELLED';

export const VALID_SOCIAL_STATUSES: SocialPostStatus[] = [
  'DRAFT',
  'HOLD',
  'READY',
  'PUBLISHED',
  'PUBLISHED_HISTORY',
  'FAILED',
  'CANCELLED',
];

export type SocialFieldKey =
  | 'channelId'
  | 'postId'
  | 'campaignId'
  | 'title'
  | 'hook'
  | 'captionVi'
  | 'captionEn'
  | 'scheduledDate'
  | 'scheduledTime'
  | 'timezone'
  | 'mediaUrl1'
  | 'mediaUrl2'
  | 'mediaUrl3'
  | 'mediaRatio1'
  | 'mediaRatio2'
  | 'mediaRatio3'
  | 'status'
  | 'assignedTo'
  | 'priority'
  | 'approval'
  | 'notes'
  | 'publishedAt'
  | 'lastUpdated';

export interface SocialFieldDefinition {
  key: SocialFieldKey;
  labelVi: string;
  required?: boolean;
  aliases: string[];
}

export const SOCIAL_MASTER_FIELDS: SocialFieldDefinition[] = [
  { key: 'postId', labelVi: 'Mã bài đăng (Post ID)', required: true, aliases: ['post id', 'post_id', 'postid', 'ma bai', 'mã bài', 'id', 'code', 'vo'] },
  { key: 'channelId', labelVi: 'Mã kênh (Channel ID)', aliases: ['channel id', 'channel_id', 'channel', 'kenh', 'kênh', 'ma kenh'] },
  { key: 'campaignId', labelVi: 'Chiến dịch (Campaign ID)', aliases: ['campaign id', 'campaign_id', 'campaign', 'chien dich', 'chiến dịch'] },
  { key: 'title', labelVi: 'Tiêu đề', aliases: ['title', 'tieu de', 'tiêu đề', 'chu de', 'chủ đề', 'topic', 'name'] },
  { key: 'hook', labelVi: 'Hook mở đầu', aliases: ['hook', 'mo dau', 'mở đầu', 'headline'] },
  { key: 'captionVi', labelVi: 'Caption (VI)', aliases: ['caption vi', 'caption_vi', 'caption', 'noi dung', 'nội dung', 'content'] },
  { key: 'captionEn', labelVi: 'Caption (EN)', aliases: ['caption en', 'caption_en', 'english caption'] },
  { key: 'scheduledDate', labelVi: 'Ngày đăng', aliases: ['scheduled date', 'scheduled_date', 'date', 'ngay dang', 'ngày đăng', 'ngay'] },
  { key: 'scheduledTime', labelVi: 'Giờ đăng', aliases: ['scheduled time', 'scheduled_time', 'time', 'gio dang', 'giờ đăng', 'gio'] },
  { key: 'timezone', labelVi: 'Múi giờ', aliases: ['timezone', 'tz', 'mui gio', 'múi giờ'] },
  { key: 'mediaUrl1', labelVi: 'Media URL 1 (4:5)', aliases: ['media 1', 'media_1', 'media url 1', 'image 1', 'anh 1', 'ảnh 1'] },
  { key: 'mediaUrl2', labelVi: 'Media URL 2 (1:1)', aliases: ['media 2', 'media_2', 'media url 2', 'image 2', 'anh 2', 'ảnh 2'] },
  { key: 'mediaUrl3', labelVi: 'Media URL 3 (1:1)', aliases: ['media 3', 'media_3', 'media url 3', 'image 3', 'anh 3', 'ảnh 3'] },
  { key: 'mediaRatio1', labelVi: 'Tỷ lệ Media 1', aliases: ['ratio 1', 'aspect 1', 'ty le 1'] },
  { key: 'mediaRatio2', labelVi: 'Tỷ lệ Media 2', aliases: ['ratio 2', 'aspect 2', 'ty le 2'] },
  { key: 'mediaRatio3', labelVi: 'Tỷ lệ Media 3', aliases: ['ratio 3', 'aspect 3', 'ty le 3'] },
  { key: 'status', labelVi: 'Trạng thái', required: true, aliases: ['status', 'trang thai', 'trạng thái', 'state'] },
  { key: 'assignedTo', labelVi: 'Người phụ trách', aliases: ['assigned', 'assigned to', 'owner', 'phu trach', 'phụ trách'] },
  { key: 'priority', labelVi: 'Mức ưu tiên', aliases: ['priority', 'uu tien', 'ưu tiên'] },
  { key: 'approval', labelVi: 'Phê duyệt', aliases: ['approval', 'approved', 'phe duyet', 'phê duyệt', 'duyet'] },
  { key: 'notes', labelVi: 'Ghi chú', aliases: ['notes', 'note', 'ghi chu', 'ghi chú', 'comment'] },
  { key: 'publishedAt', labelVi: 'Thời điểm đã đăng', aliases: ['published at', 'published_at', 'da dang luc'] },
  { key: 'lastUpdated', labelVi: 'Cập nhật cuối', aliases: ['last updated', 'updated at', 'updated_at', 'cap nhat'] },
];

export type MediaVerificationState = 'VERIFIED' | 'UNVERIFIED' | 'INVALID_URL' | 'EMPTY';

export interface MediaSequenceIssue {
  slot: 1 | 2 | 3;
  expectedRatio: '4:5' | '1:1';
  actualRatio?: string;
  url: string;
  verificationState: MediaVerificationState;
  messageVi: string;
}

export interface SocialMasterRecord {
  rowNumber: number;
  postId: string;
  channelId: string;
  campaignId: string;
  title: string;
  hook: string;
  captionVi: string;
  captionEn: string;
  scheduledDate: string;
  scheduledTime: string;
  timezone: string;
  mediaUrl1: string;
  mediaUrl2: string;
  mediaUrl3: string;
  mediaRatio1: string;
  mediaRatio2: string;
  mediaRatio3: string;
  status: string;
  normalizedStatus: SocialPostStatus | 'UNKNOWN';
  assignedTo: string;
  priority: string;
  approval: string;
  notes: string;
  publishedAt: string;
  lastUpdated: string;
  isDuplicateId: boolean;
  missingFields: string[];
  mediaIssues: MediaSequenceIssue[];
  validationOk: boolean;
  rawRow: Record<string, string>;
}

export interface SocialMasterDashboardSummary {
  totalRecords: number;
  statusCounts: Record<SocialPostStatus | 'UNKNOWN', number>;
  duplicatePostIds: string[];
  missingFieldCount: number;
  mediaIssueCount: number;
  unverifiedMediaCount: number;
  validationPassCount: number;
  validationFailCount: number;
  nextScheduled: SocialMasterRecord[];
}

export interface DuplicatePublishingGuardResult {
  allowed: boolean;
  requiresOverride: boolean;
  reasonVi?: string;
}

export interface WorkbookDiffResult {
  added: SocialMasterRecord[];
  removed: SocialMasterRecord[];
  unchanged: string[];
  changed: Array<{
    postId: string;
    diffs: Array<{ field: string; before: string; after: string }>;
  }>;
  sourceTotal: number;
  targetTotal: number;
}

function normalizeHeader(h: string): string {
  return (h || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function autoMapHeadersToSocialFields(headers: string[]): Partial<Record<SocialFieldKey, number>> {
  const mapping: Partial<Record<SocialFieldKey, number>> = {};
  const normalized = headers.map((h) => normalizeHeader(h));

  for (const field of SOCIAL_MASTER_FIELDS) {
    const exactIdx = normalized.findIndex((h) =>
      field.aliases.some((alias) => normalizeHeader(alias) === h)
    );
    if (exactIdx >= 0) {
      mapping[field.key] = exactIdx;
      continue;
    }
    const partialIdx = normalized.findIndex((h) =>
      h.length > 0 && field.aliases.some((alias) => h.includes(normalizeHeader(alias)))
    );
    if (partialIdx >= 0 && !Object.values(mapping).includes(partialIdx)) {
      mapping[field.key] = partialIdx;
    }
  }
  return mapping;
}

export function normalizeSocialStatus(raw: string): SocialPostStatus | 'UNKNOWN' {
  const up = (raw || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (VALID_SOCIAL_STATUSES.includes(up as SocialPostStatus)) {
    return up as SocialPostStatus;
  }
  return 'UNKNOWN';
}

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Validates carousel media sequence (expected 4:5, 1:1, 1:1) without ever silently
 * fetching external URLs. Any external HTTPS/HTTP URL is explicitly marked UNVERIFIED.
 */
export function validateMediaSequence(record: {
  mediaUrl1: string;
  mediaUrl2: string;
  mediaUrl3: string;
  mediaRatio1: string;
  mediaRatio2: string;
  mediaRatio3: string;
}): MediaSequenceIssue[] {
  const slots: Array<{ slot: 1 | 2 | 3; url: string; ratio: string; expected: '4:5' | '1:1' }> = [
    { slot: 1, url: record.mediaUrl1.trim(), ratio: record.mediaRatio1.trim(), expected: '4:5' },
    { slot: 2, url: record.mediaUrl2.trim(), ratio: record.mediaRatio2.trim(), expected: '1:1' },
    { slot: 3, url: record.mediaUrl3.trim(), ratio: record.mediaRatio3.trim(), expected: '1:1' },
  ];

  const issues: MediaSequenceIssue[] = [];
  for (const s of slots) {
    if (!s.url) {
      continue;
    }
    if (!isValidHttpUrl(s.url)) {
      issues.push({
        slot: s.slot,
        expectedRatio: s.expected,
        actualRatio: s.ratio || undefined,
        url: s.url,
        verificationState: 'INVALID_URL',
        messageVi: `Media #${s.slot}: URL không hợp lệ (cần http:// hoặc https://).`,
      });
      continue;
    }
    if (s.ratio && s.ratio !== s.expected) {
      issues.push({
        slot: s.slot,
        expectedRatio: s.expected,
        actualRatio: s.ratio,
        url: s.url,
        verificationState: 'UNVERIFIED',
        messageVi: `Media #${s.slot}: tỷ lệ khai báo ${s.ratio} khác chuẩn ${s.expected}. URL chưa xác minh trực tuyến.`,
      });
      continue;
    }
    issues.push({
      slot: s.slot,
      expectedRatio: s.expected,
      actualRatio: s.ratio || undefined,
      url: s.url,
      verificationState: 'UNVERIFIED',
      messageVi: `Media #${s.slot}: UNVERIFIED (chưa kiểm tra trực tuyến URL ngoài).`,
    });
  }
  return issues;
}

/**
 * Duplicate publishing guard: prevents accidentally moving PUBLISHED or PUBLISHED_HISTORY
 * back to READY without an explicit manual override reason.
 */
export function checkDuplicatePublishingGuard(
  currentStatusRaw: string,
  nextStatusRaw: string,
  overrideReason?: string
): DuplicatePublishingGuardResult {
  const current = normalizeSocialStatus(currentStatusRaw);
  const next = normalizeSocialStatus(nextStatusRaw);

  if ((current === 'PUBLISHED' || current === 'PUBLISHED_HISTORY') && next === 'READY') {
    if (overrideReason && overrideReason.trim().length >= 6) {
      return {
        allowed: true,
        requiresOverride: true,
        reasonVi: `Đã xác nhận ghi đè thủ công: ${overrideReason.trim()}`,
      };
    }
    return {
      allowed: false,
      requiresOverride: true,
      reasonVi: `Chặn đăng trùng: bài đang ở trạng thái ${current}, không được chuyển ngược về READY nếu không có xác nhận và lý do ghi đè.`,
    };
  }
  return { allowed: true, requiresOverride: false };
}

/**
 * Reads an ExcelSheet into typed SocialMasterRecord[] using either caller-provided
 * mapping or automatic header detection.
 */
export function extractSocialMasterRecords(
  sheet: ExcelSheet,
  options: {
    headerRow?: number;
    mapping?: Partial<Record<SocialFieldKey, number>>;
  } = {}
): {
  headers: string[];
  mapping: Partial<Record<SocialFieldKey, number>>;
  records: SocialMasterRecord[];
  summary: SocialMasterDashboardSummary;
} {
  const headerRow = options.headerRow ?? 1;
  let maxRow = headerRow;
  let maxCol = sheet.colCount || 1;

  for (const addr of Object.keys(sheet.cells || {})) {
    const m = addr.match(/^([A-Z]+)(\d+)$/i);
    if (!m) continue;
    const r = Number(m[2]);
    if (r > maxRow) maxRow = r;
    const letters = m[1].toUpperCase();
    let cIdx = 0;
    for (let i = 0; i < letters.length; i += 1) {
      cIdx = cIdx * 26 + (letters.charCodeAt(i) - 64);
    }
    if (cIdx > maxCol) maxCol = cIdx;
  }

  const headers: string[] = [];
  for (let c = 0; c < maxCol; c += 1) {
    const addr = `${colIndexToLetter(c)}${headerRow}`;
    headers.push(String(sheet.cells[addr] ?? '').trim());
  }

  const mapping = options.mapping ?? autoMapHeadersToSocialFields(headers);

  const getField = (rowVals: string[], key: SocialFieldKey): string => {
    const idx = mapping[key];
    if (idx === undefined || idx < 0) return '';
    return String(rowVals[idx] ?? '').trim();
  };

  const draftRecords: SocialMasterRecord[] = [];
  const idCounts = new Map<string, number>();

  for (let r = headerRow + 1; r <= maxRow; r += 1) {
    const rowVals: string[] = [];
    const rawRow: Record<string, string> = {};
    let hasAny = false;

    for (let c = 0; c < maxCol; c += 1) {
      const addr = `${colIndexToLetter(c)}${r}`;
      const val = String(sheet.cells[addr] ?? '');
      rowVals.push(val);
      rawRow[headers[c] || colIndexToLetter(c)] = val;
      if (val.trim() !== '') hasAny = true;
    }
    if (!hasAny) continue;

    const postId = getField(rowVals, 'postId');
    if (postId) {
      idCounts.set(postId, (idCounts.get(postId) || 0) + 1);
    }

    const mediaUrl1 = getField(rowVals, 'mediaUrl1');
    const mediaUrl2 = getField(rowVals, 'mediaUrl2');
    const mediaUrl3 = getField(rowVals, 'mediaUrl3');
    const mediaRatio1 = getField(rowVals, 'mediaRatio1');
    const mediaRatio2 = getField(rowVals, 'mediaRatio2');
    const mediaRatio3 = getField(rowVals, 'mediaRatio3');
    const status = getField(rowVals, 'status');
    const normalizedStatus = normalizeSocialStatus(status);

    const missingFields: string[] = [];
    if (!postId) missingFields.push('Post ID');
    if (!status) missingFields.push('Status');

    const mediaIssues = validateMediaSequence({
      mediaUrl1,
      mediaUrl2,
      mediaUrl3,
      mediaRatio1,
      mediaRatio2,
      mediaRatio3,
    });

    draftRecords.push({
      rowNumber: r,
      postId,
      channelId: getField(rowVals, 'channelId'),
      campaignId: getField(rowVals, 'campaignId'),
      title: getField(rowVals, 'title'),
      hook: getField(rowVals, 'hook'),
      captionVi: getField(rowVals, 'captionVi'),
      captionEn: getField(rowVals, 'captionEn'),
      scheduledDate: getField(rowVals, 'scheduledDate'),
      scheduledTime: getField(rowVals, 'scheduledTime'),
      timezone: getField(rowVals, 'timezone') || DEFAULT_SOCIAL_TIMEZONE,
      mediaUrl1,
      mediaUrl2,
      mediaUrl3,
      mediaRatio1,
      mediaRatio2,
      mediaRatio3,
      status,
      normalizedStatus,
      assignedTo: getField(rowVals, 'assignedTo'),
      priority: getField(rowVals, 'priority'),
      approval: getField(rowVals, 'approval'),
      notes: getField(rowVals, 'notes'),
      publishedAt: getField(rowVals, 'publishedAt'),
      lastUpdated: getField(rowVals, 'lastUpdated'),
      isDuplicateId: false,
      missingFields,
      mediaIssues,
      validationOk: true,
      rawRow,
    });
  }

  const duplicatePostIds = Array.from(idCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([id]) => id);
  const dupSet = new Set(duplicatePostIds);

  const statusCounts: Record<SocialPostStatus | 'UNKNOWN', number> = {
    DRAFT: 0,
    HOLD: 0,
    READY: 0,
    PUBLISHED: 0,
    PUBLISHED_HISTORY: 0,
    FAILED: 0,
    CANCELLED: 0,
    UNKNOWN: 0,
  };

  let missingFieldCount = 0;
  let mediaIssueCount = 0;
  let unverifiedMediaCount = 0;
  let validationPassCount = 0;
  let validationFailCount = 0;

  const records = draftRecords.map((rec) => {
    const isDuplicateId = rec.postId !== '' && dupSet.has(rec.postId);
    const hasInvalidMedia = rec.mediaIssues.some((m) => m.verificationState === 'INVALID_URL');
    const hasRatioMismatch = rec.mediaIssues.some((m) => m.actualRatio && m.actualRatio !== m.expectedRatio);
    const validationOk =
      !isDuplicateId &&
      rec.missingFields.length === 0 &&
      rec.normalizedStatus !== 'UNKNOWN' &&
      !hasInvalidMedia &&
      !hasRatioMismatch;

    statusCounts[rec.normalizedStatus] += 1;
    if (rec.missingFields.length > 0) missingFieldCount += 1;
    if (hasInvalidMedia || hasRatioMismatch) mediaIssueCount += 1;
    unverifiedMediaCount += rec.mediaIssues.filter((m) => m.verificationState === 'UNVERIFIED').length;
    if (validationOk) validationPassCount += 1;
    else validationFailCount += 1;

    return {
      ...rec,
      isDuplicateId,
      validationOk,
    };
  });

  const nextScheduled = [...records]
    .filter((r) => r.scheduledDate && (r.normalizedStatus === 'READY' || r.normalizedStatus === 'HOLD' || r.normalizedStatus === 'DRAFT'))
    .sort((a, b) => `${a.scheduledDate} ${a.scheduledTime}`.localeCompare(`${b.scheduledDate} ${b.scheduledTime}`))
    .slice(0, 5);

  return {
    headers,
    mapping,
    records,
    summary: {
      totalRecords: records.length,
      statusCounts,
      duplicatePostIds,
      missingFieldCount,
      mediaIssueCount,
      unverifiedMediaCount,
      validationPassCount,
      validationFailCount,
      nextScheduled,
    },
  };
}

/**
 * Dry-run workbook comparator for Google Sheets coexistence.
 * Compares `sourceRecords` (e.g., incoming CSV/XLSX exported from Google Sheets) against `targetRecords`
 * (current VinaSheet tab) keyed by `postId`. Zero mutation performed.
 */
export function compareMasterDataWorkbooks(
  sourceRecords: SocialMasterRecord[],
  targetRecords: SocialMasterRecord[]
): WorkbookDiffResult {
  const compareFields: Array<keyof SocialMasterRecord> = [
    'channelId',
    'campaignId',
    'title',
    'hook',
    'captionVi',
    'captionEn',
    'scheduledDate',
    'scheduledTime',
    'timezone',
    'mediaUrl1',
    'mediaUrl2',
    'mediaUrl3',
    'status',
    'assignedTo',
    'priority',
    'approval',
    'notes',
    'publishedAt',
  ];

  const srcById = new Map<string, SocialMasterRecord>();
  const tgtById = new Map<string, SocialMasterRecord>();
  sourceRecords.forEach((r) => {
    if (r.postId) srcById.set(r.postId, r);
  });
  targetRecords.forEach((r) => {
    if (r.postId) tgtById.set(r.postId, r);
  });

  const added: SocialMasterRecord[] = [];
  const removed: SocialMasterRecord[] = [];
  const unchanged: string[] = [];
  const changed: WorkbookDiffResult['changed'] = [];

  for (const [id, src] of srcById.entries()) {
    const tgt = tgtById.get(id);
    if (!tgt) {
      added.push(src);
      continue;
    }
    const diffs: Array<{ field: string; before: string; after: string }> = [];
    for (const f of compareFields) {
      const b = String(tgt[f] ?? '');
      const a = String(src[f] ?? '');
      if (b !== a) diffs.push({ field: f, before: b, after: a });
    }
    if (diffs.length > 0) changed.push({ postId: id, diffs });
    else unchanged.push(id);
  }

  for (const [id, tgt] of tgtById.entries()) {
    if (!srcById.has(id)) {
      removed.push(tgt);
    }
  }

  return {
    added,
    removed,
    unchanged,
    changed,
    sourceTotal: sourceRecords.length,
    targetTotal: targetRecords.length,
  };
}
