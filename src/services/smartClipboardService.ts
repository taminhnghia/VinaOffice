export type SmartClipboardActionId =
  | 'send_to_vinadoc'
  | 'parse_table_to_vinasheet'
  | 'send_to_vinaslide'
  | 'create_task'
  | 'translate_with_confirm'
  | 'open_related_utility';

export interface SmartClipboardAction {
  id: SmartClipboardActionId;
  labelVi: string;
  targetDeepLink: string;
  requiresExplicitConsent: boolean;
  uploadsExternally: boolean;
}

/**
 * Inspects user-selected text locally and suggests safe cross-application actions.
 * Never uploads clipboard text silently to external AI providers.
 */
export function resolveSmartClipboardActions(rawText: string): SmartClipboardAction[] {
  const text = String(rawText || '').trim();
  if (!text) return [];

  const actions: SmartClipboardAction[] = [
    {
      id: 'send_to_vinadoc',
      labelVi: 'Đưa nội dung vào VinaDoc',
      targetDeepLink: '/?section=word',
      requiresExplicitConsent: false,
      uploadsExternally: false,
    },
    {
      id: 'create_task',
      labelVi: 'Tạo đầu việc mới trên VinaTask',
      targetDeepLink: '/?section=utilities&tool=vina_task_hub',
      requiresExplicitConsent: false,
      uploadsExternally: false,
    },
  ];

  const rows = parseTextAsTableRows(text);
  if (rows.length >= 2 && rows[0].length >= 2) {
    actions.unshift({
      id: 'parse_table_to_vinasheet',
      labelVi: `Chuyển bảng (${rows.length}×${rows[0].length}) sang VinaSheet`,
      targetDeepLink: '/?section=excel',
      requiresExplicitConsent: false,
      uploadsExternally: false,
    });
  }

  if (text.length >= 40) {
    actions.push({
      id: 'send_to_vinaslide',
      labelVi: 'Tạo dàn ý slide trên VinaSlide',
      targetDeepLink: '/?section=ppt',
      requiresExplicitConsent: false,
      uploadsExternally: false,
    });
  }

  actions.push(
    {
      id: 'translate_with_confirm',
      labelVi: 'Dịch văn bản (chỉ gửi AI khi xác nhận)',
      targetDeepLink: '/?section=utilities&tool=ai_translate',
      requiresExplicitConsent: true,
      uploadsExternally: true,
    },
    {
      id: 'open_related_utility',
      labelVi: 'Chuẩn hóa chữ tiếng Việt (Nét Việt)',
      targetDeepLink: '/?section=utilities&tool=vn_encoding',
      requiresExplicitConsent: false,
      uploadsExternally: false,
    }
  );

  return actions;
}

/**
 * Parses TSV or CSV text cleanly on the client without external dependencies.
 */
export function parseTextAsTableRows(rawText: string, maxRows = 200, maxCols = 30): string[][] {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0)
    .slice(0, maxRows);
  if (lines.length === 0) return [];

  const delimiter = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  return lines.map((line) => line.split(delimiter).slice(0, maxCols).map((c) => c.trim()));
}

/**
 * Safe user-initiated browser clipboard read with graceful fallback when permission is denied.
 */
export async function safeReadBrowserClipboardText(): Promise<
  { ok: true; text: string } | { ok: false; reason: 'unsupported' | 'permission_denied' }
> {
  if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
    return { ok: false, reason: 'unsupported' };
  }
  try {
    const text = await navigator.clipboard.readText();
    return { ok: true, text };
  } catch {
    return { ok: false, reason: 'permission_denied' };
  }
}
