import type { WordCustomMargins, WordPayload } from '../types';

/** Safety guardrails for untrusted client-side document/spreadsheet/ZIP parsing (V4.3 Phase 02). */
export const MAX_IMPORT_FILE_BYTES = 25 * 1024 * 1024; // 25 MB hard cap per imported file
export const MAX_SPREADSHEET_FILE_BYTES = 15 * 1024 * 1024; // 15 MB cap for XLSX/CSV parsing
export const MAX_ZIP_ENTRIES = 1_500;
export const MAX_DECOMPRESSED_BYTES = 80 * 1024 * 1024; // 80 MB total uncompressed guard

export function assertSafeImportFileSize(
  file: { name: string; size: number },
  maxBytes = MAX_IMPORT_FILE_BYTES
): void {
  if (!Number.isFinite(file.size) || file.size < 0) {
    throw new Error(`Tệp "${file.name}" có dung lượng không hợp lệ.`);
  }
  if (file.size > maxBytes) {
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(
      `Tệp "${file.name}" vượt giới hạn an toàn (${limitMb} MB) khi xử lý trực tiếp trên trình duyệt.`
    );
  }
}

export interface ZipEntryLike {
  dir?: boolean;
  name: string;
  _data?: { uncompressedSize?: number };
}

/**
 * Inspects ZIP archive metadata before decompressing contents to defend against
 * ZIP-bomb / excessive-entry DoS attacks in DOCX/XLSX/PPTX files.
 */
export function validateZipArchiveSafety(
  entries: ZipEntryLike[],
  options: { maxEntries?: number; maxTotalBytes?: number } = {}
): { ok: true; entryCount: number; estimatedBytes: number } | { ok: false; reason: string } {
  const maxEntries = options.maxEntries ?? MAX_ZIP_ENTRIES;
  const maxTotalBytes = options.maxTotalBytes ?? MAX_DECOMPRESSED_BYTES;
  if (entries.length > maxEntries) {
    return {
      ok: false,
      reason: `Tệp nén chứa quá nhiều mục (${entries.length} > ${maxEntries}), từ chối giải nén để bảo vệ trình duyệt.`,
    };
  }
  let estimatedBytes = 0;
  for (const entry of entries) {
    const size = Number(entry._data?.uncompressedSize || 0);
    if (size > 0 && Number.isFinite(size)) {
      estimatedBytes += size;
    }
    if (estimatedBytes > maxTotalBytes) {
      return {
        ok: false,
        reason: `Dung lượng giải nén dự kiến vượt ngưỡng an toàn (${Math.round(maxTotalBytes / (1024 * 1024))} MB).`,
      };
    }
    if (entry.name.includes('..') && /(^|[\\/])\.\.([\\/]|$)/.test(entry.name)) {
      return { ok: false, reason: `Phát hiện đường dẫn không an toàn trong tệp nén: ${entry.name}` };
    }
  }
  return { ok: true, entryCount: entries.length, estimatedBytes };
}

export function resolveWordMarginsCm(
  payload: Pick<WordPayload, 'margins' | 'customMargins'>
): WordCustomMargins {
  if (payload.margins === 'custom' && payload.customMargins) {
    return {
      top: Math.max(0.5, Math.min(6, Number(payload.customMargins.top) || 2.54)),
      bottom: Math.max(0.5, Math.min(6, Number(payload.customMargins.bottom) || 2.54)),
      left: Math.max(0.5, Math.min(6, Number(payload.customMargins.left) || 2.54)),
      right: Math.max(0.5, Math.min(6, Number(payload.customMargins.right) || 2.54)),
    };
  }
  if (payload.margins === 'vn_official') return { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 };
  if (payload.margins === 'narrow') return { top: 1.27, bottom: 1.27, left: 1.27, right: 1.27 };
  if (payload.margins === 'wide') return { top: 2.54, bottom: 2.54, left: 4.5, right: 4.5 };
  return { top: 2.54, bottom: 2.54, left: 2.54, right: 2.54 };
}

/**
 * Reliable file download helper with zero heavy Office/PDF dependencies.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      document.body.removeChild(a);
    } catch {
      // ignore
    }
    URL.revokeObjectURL(url);
  }, 4000);
}

export function sanitizeFilename(name: string, fallback = 'VinaOffice_Document'): string {
  const cleaned = (name || '')
    .normalize('NFC')
    .replace(/[<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, '_')
    .trim();
  return cleaned.slice(0, 80) || fallback;
}

export interface PrintOptions {
  title: string;
  bodyHtml: string;
  extraCss?: string;
  pageSize?: 'A4' | 'Letter' | 'A5';
  orientation?: 'portrait' | 'landscape';
  marginsCm?: WordCustomMargins;
}

/**
 * Synchronous main-document print engine that preserves user gesture activation
 * AND accurately detects whether a sandboxed iframe blocked window.print().
 */
export function printDocumentReliable(opts: PrintOptions): 'printed' | 'sandbox_blocked' {
  const margins = opts.marginsCm || { top: 1.8, bottom: 1.8, left: 2.0, right: 1.8 };
  const pageSize = opts.pageSize || 'A4';
  const orientation = opts.orientation || 'portrait';

  let mount = document.getElementById('vinaoffice-print-mount');
  if (!mount) {
    mount = document.createElement('div');
    mount.id = 'vinaoffice-print-mount';
    document.body.appendChild(mount);
  }

  let styleEl = document.getElementById('vinaoffice-print-page-style') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'vinaoffice-print-page-style';
    document.head.appendChild(styleEl);
  }

  styleEl.textContent = `
    @page {
      size: ${pageSize} ${orientation};
      margin: ${margins.top}cm ${margins.right}cm ${margins.bottom}cm ${margins.left}cm;
    }
    #vinaoffice-print-mount {
      width: 100%;
      box-sizing: border-box;
      font-size: 11.25pt;
      line-height: 1.65;
      color: #0f172a;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    #vinaoffice-print-mount * { box-sizing: border-box; }
    #vinaoffice-print-mount table.vina-print-table {
      border-collapse: collapse;
      width: 100%;
      margin: 0 !important;
      padding: 0 !important;
      border: none !important;
      break-inside: auto !important;
      page-break-inside: auto !important;
    }
    #vinaoffice-print-mount table.vina-print-table > thead > tr > td,
    #vinaoffice-print-mount table.vina-print-table > tbody > tr > td,
    #vinaoffice-print-mount table.vina-print-table > tfoot > tr > td {
      border: none !important;
      padding: 0 !important;
      background: transparent !important;
    }
    #vinaoffice-print-mount table:not(.vina-print-table) { border-collapse: collapse; width: 100%; margin: 10px 0; }
    #vinaoffice-print-mount table:not(.vina-print-table) tr,
    #vinaoffice-print-mount figure,
    #vinaoffice-print-mount .word-chart-figure,
    #vinaoffice-print-mount .word-diagram-block,
    #vinaoffice-print-mount .word-visual-banner,
    #vinaoffice-print-mount .word-kpi-grid { break-inside: avoid; page-break-inside: avoid; }
    #vinaoffice-print-mount h1,
    #vinaoffice-print-mount h2,
    #vinaoffice-print-mount h3 { break-after: avoid; page-break-after: avoid; }
    #vinaoffice-print-mount table:not(.vina-print-table) th,
    #vinaoffice-print-mount table:not(.vina-print-table) td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
    #vinaoffice-print-mount table:not(.vina-print-table) th { background: #f1f5f9; font-weight: 600; }
    #vinaoffice-print-mount img { max-width: 100%; height: auto; }
    #vinaoffice-print-mount .word-page-break,
    #vinaoffice-print-mount .word-section-break { page-break-after: always; break-after: page; height: 1px; margin: 0; padding: 0; border: none; visibility: hidden; }
    #vinaoffice-print-mount .vina-blank-line { min-height: 1em; margin: 0 0 0.55em 0; }
    #vinaoffice-print-mount p { min-height: 1em; margin: 0 0 0.55em 0; }
    #vinaoffice-print-mount p:empty::before { content: "\\00a0"; display: inline-block; }
    #vinaoffice-print-mount .word-callout { padding: 12px 14px; border: 1px solid #bfdbfe; background: #eff6ff; border-radius: 6px; margin: 12px 0; break-inside: avoid; page-break-inside: avoid; }
    ${opts.extraCss || ''}
  `;

  mount.innerHTML = opts.bodyHtml;
  const prevTitle = document.title;
  document.title = opts.title || prevTitle;
  document.body.classList.add('vinaoffice-printing');

  let beforePrintFired = false;
  const onBeforePrint = () => {
    beforePrintFired = true;
  };
  const cleanup = () => {
    document.body.classList.remove('vinaoffice-printing');
    document.title = prevTitle;
    window.removeEventListener('beforeprint', onBeforePrint);
    window.removeEventListener('afterprint', cleanup);
  };

  window.addEventListener('beforeprint', onBeforePrint);
  window.addEventListener('afterprint', cleanup);

  try {
    window.print();
  } catch {
    cleanup();
    return 'sandbox_blocked';
  }

  if (!beforePrintFired) {
    cleanup();
    return 'sandbox_blocked';
  }

  setTimeout(cleanup, 1200);
  return 'printed';
}

export function printHtmlSafely(title: string, bodyHtml: string, extraCss = ''): boolean {
  const status = printDocumentReliable({ title, bodyHtml, extraCss });
  return status === 'printed';
}
