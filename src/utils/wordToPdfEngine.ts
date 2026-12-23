import mammoth from 'mammoth';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { downloadBlob, sanitizeFilename } from './fileHelpers';
import type { WordFloatingObject, WordPayload } from '../types';

export type WordToPdfPaperSize = 'A4' | 'Letter' | 'A5';
export type WordToPdfOrientation = 'portrait' | 'landscape';
export type WordToPdfPresetId = 'nd30' | 'standard' | 'thesis' | 'compact' | 'executive';
export type WordToPdfFontId = 'times' | 'inter' | 'roboto' | 'arial' | 'georgia';
export type WordToPdfPageNumFormat = 'page_of_total' | 'trang_of_total' | 'arabic' | 'roman_lower' | 'roman_upper';
export type WordToPdfPageNumPos = 'footer_center' | 'footer_right' | 'footer_left' | 'header_right' | 'header_left' | 'none';
export type WordToPdfQuality = 'standard' | 'high' | 'ultra';
export type WordToPdfBorderStyle = 'none' | 'thin' | 'double';

export interface WordToPdfMarginsCm {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface WordToPdfOptions {
  preset: WordToPdfPresetId;
  paperSize: WordToPdfPaperSize;
  orientation: WordToPdfOrientation;
  marginsCm: WordToPdfMarginsCm;
  fontId: WordToPdfFontId;
  fontSizePt: number;
  lineSpacing: number;
  paragraphSpacePt: number;
  firstLineIndentCm: number;
  justifyBody: boolean;
  collapseBlankLines: boolean;
  keepHeadingsWithNext: boolean;
  preventSplitBlocks: boolean;
  repeatTableHeader: boolean;
  polishTables: boolean;
  fitImagesToPage: boolean;
  normalizeFonts: boolean;
  trimEdgeWhitespace: boolean;
  headerText: string;
  footerText: string;
  pageNumberFormat: WordToPdfPageNumFormat;
  pageNumberPosition: WordToPdfPageNumPos;
  pageNumberStartAt: number;
  differentFirstPage: boolean;
  watermarkText: string;
  borderStyle: WordToPdfBorderStyle;
  accentColor: string;
  quality: WordToPdfQuality;
  customFontCss?: string;
}

export interface ExportPaginatedPdfConfig {
  autoDownload?: boolean;
  pageBackground?: string;
  floatingObjects?: WordFloatingObject[];
  editorSheetStridePx?: number;
}

const VINADOC_PAGE_BG: Record<string, string> = {
  white: '#ffffff',
  ivory: '#fcfaf2',
  sky: '#f0f7ff',
  sepia: '#f7f0df',
  eye_green: '#e3edcd',
  dark: '#ffffff',
};

export function resolveVinaDocPageBg(pageColor?: WordPayload['pageColor']): string {
  return (pageColor && VINADOC_PAGE_BG[pageColor]) || '#ffffff';
}

/**
 * Faithfully converts a VinaDoc WordPayload into WordToPdfOptions so direct PDF exports
 * and Word → PDF Studio preserve the author's exact page size, margins, font, spacing,
 * headers, footers, page numbering, borders, and watermark with clean block-level pagination.
 */
export function buildOptionsFromWordPayload(
  payload: WordPayload,
  marginsCm: WordToPdfMarginsCm,
  customFontCss?: string
): WordToPdfOptions {
  const f = (payload.fontFamily || '').toLowerCase();
  const fontId: WordToPdfFontId =
    f.includes('times') || f.includes('serif')
      ? 'times'
      : f.includes('georgia')
      ? 'georgia'
      : f.includes('roboto')
      ? 'roboto'
      : f.includes('arial')
      ? 'arial'
      : 'inter';

  const showNums = payload.showPageNumbers ?? true;
  const rawPos = payload.pageNumberPosition || 'footer_right';
  const pageNumberPosition: WordToPdfPageNumPos = !showNums
    ? 'none'
    : rawPos === 'header_center'
    ? 'header_right'
    : rawPos;
  const rawFmt = payload.pageNumberFormat || 'page_of_total';
  const pageNumberFormat: WordToPdfPageNumFormat =
    rawFmt === 'arabic' || rawFmt === 'roman_lower' || rawFmt === 'roman_upper'
      ? rawFmt
      : 'page_of_total';

  const hasHeaderChrome =
    Boolean((payload.headerText || '').trim()) || pageNumberPosition.startsWith('header_');
  const hasFooterChrome =
    Boolean((payload.footerText || '').trim()) || pageNumberPosition.startsWith('footer_');

  // Ensure header/footer bands never collide with body text when margins are narrow
  const safeMargins: WordToPdfMarginsCm = {
    top: hasHeaderChrome ? Math.max(1.7, marginsCm.top) : marginsCm.top,
    bottom: hasFooterChrome ? Math.max(2.0, marginsCm.bottom) : marginsCm.bottom,
    left: marginsCm.left,
    right: marginsCm.right,
  };

  const borderStyle: WordToPdfBorderStyle =
    payload.pageBorder === 'double'
      ? 'double'
      : payload.pageBorder === 'thin' || payload.pageBorder === 'dashed' || payload.pageBorder === 'ornate'
      ? 'thin'
      : 'none';

  return {
    preset: payload.margins === 'vn_official' ? 'nd30' : 'standard',
    paperSize: payload.pageSize || 'A4',
    orientation: payload.orientation || 'portrait',
    marginsCm: safeMargins,
    fontId,
    // Exact match to VinaDoc editor canvas (15px === 11.25pt)
    fontSizePt: 11.25,
    lineSpacing: payload.lineSpacing || 1.65,
    paragraphSpacePt: payload.paragraphSpaceAfterPt ?? 6,
    firstLineIndentCm: payload.firstLineIndentCm || 0,
    justifyBody: false,
    collapseBlankLines: false,
    keepHeadingsWithNext: true,
    preventSplitBlocks: true,
    repeatTableHeader: true,
    polishTables: false,
    fitImagesToPage: true,
    normalizeFonts: false,
    trimEdgeWhitespace: false,
    headerText: payload.headerText || '',
    footerText: payload.footerText || '',
    pageNumberFormat,
    pageNumberPosition,
    pageNumberStartAt: Math.max(1, payload.pageNumberStartAt || 1),
    differentFirstPage: Boolean(payload.differentFirstPage),
    watermarkText: payload.watermarkText || '',
    borderStyle,
    accentColor: '#1e3a8a',
    quality: 'high',
    customFontCss,
  };
}

export interface WordToPdfPresetDef {
  id: WordToPdfPresetId;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  patch: Partial<WordToPdfOptions>;
}

export const WORD_TO_PDF_FONTS: Record<WordToPdfFontId, { label: string; css: string }> = {
  times: {
    label: 'Times New Roman',
    css: '"Times New Roman", "Liberation Serif", "Noto Serif", Georgia, serif',
  },
  inter: {
    label: 'Inter (Hiện đại)',
    css: '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
  },
  roboto: {
    label: 'Roboto (Rõ nét)',
    css: '"Roboto", "Segoe UI", Arial, sans-serif',
  },
  arial: {
    label: 'Arial (Cổ điển)',
    css: 'Arial, "Liberation Sans", Helvetica, sans-serif',
  },
  georgia: {
    label: 'Georgia (Báo chí)',
    css: 'Georgia, "Noto Serif", "Times New Roman", serif',
  },
};

export const WORD_TO_PDF_PRESETS: WordToPdfPresetDef[] = [
  {
    id: 'nd30',
    labelVi: 'Chuẩn NĐ 30',
    labelEn: 'Decree 30',
    descVi: 'A4 · Lề 2-2-3-1.5cm · Times 13pt · Căn đều · Thụt 1.27cm',
    descEn: 'Official VN admin format · 2-2-3-1.5cm · Times 13pt',
    patch: {
      paperSize: 'A4',
      orientation: 'portrait',
      marginsCm: { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 },
      fontId: 'times',
      fontSizePt: 13,
      lineSpacing: 1.32,
      paragraphSpacePt: 6,
      firstLineIndentCm: 1.27,
      justifyBody: true,
      pageNumberPosition: 'header_right',
      pageNumberFormat: 'arabic',
      differentFirstPage: true,
      accentColor: '#1e3a8a',
      borderStyle: 'none',
    },
  },
  {
    id: 'standard',
    labelVi: 'Hiện đại',
    labelEn: 'Modern Clean',
    descVi: 'A4 · Lề 2.0-2.0-2.2-2.0cm · Inter 11pt · Dễ đọc',
    descEn: 'Balanced modern layout · Inter 11pt',
    patch: {
      paperSize: 'A4',
      orientation: 'portrait',
      marginsCm: { top: 2.0, bottom: 2.0, left: 2.2, right: 2.0 },
      fontId: 'inter',
      fontSizePt: 11,
      lineSpacing: 1.45,
      paragraphSpacePt: 6,
      firstLineIndentCm: 0,
      justifyBody: true,
      pageNumberPosition: 'footer_right',
      pageNumberFormat: 'page_of_total',
      differentFirstPage: false,
      accentColor: '#2563eb',
      borderStyle: 'none',
    },
  },
  {
    id: 'thesis',
    labelVi: 'Luận văn / Báo cáo',
    labelEn: 'Thesis / Report',
    descVi: 'A4 · Lề đóng gáy 3.5cm · Times 12.5pt · Số trang giữa',
    descEn: 'Wide binding margin 3.5cm · Centered page number',
    patch: {
      paperSize: 'A4',
      orientation: 'portrait',
      marginsCm: { top: 2.2, bottom: 2.2, left: 3.2, right: 2.0 },
      fontId: 'times',
      fontSizePt: 12.5,
      lineSpacing: 1.48,
      paragraphSpacePt: 6,
      firstLineIndentCm: 1.0,
      justifyBody: true,
      pageNumberPosition: 'footer_center',
      pageNumberFormat: 'arabic',
      differentFirstPage: true,
      accentColor: '#0f172a',
      borderStyle: 'none',
    },
  },
  {
    id: 'compact',
    labelVi: 'Gọn trang',
    labelEn: 'Compact',
    descVi: 'A4 · Lề hẹp 1.27cm · Cỡ 10pt · Tiết kiệm giấy',
    descEn: 'Narrow margins · Saves paper count',
    patch: {
      paperSize: 'A4',
      orientation: 'portrait',
      marginsCm: { top: 1.27, bottom: 1.27, left: 1.27, right: 1.27 },
      fontId: 'inter',
      fontSizePt: 10,
      lineSpacing: 1.28,
      paragraphSpacePt: 4,
      firstLineIndentCm: 0,
      justifyBody: true,
      pageNumberPosition: 'footer_right',
      pageNumberFormat: 'page_of_total',
      differentFirstPage: false,
      accentColor: '#334155',
      borderStyle: 'none',
    },
  },
  {
    id: 'executive',
    labelVi: 'Doanh nghiệp',
    labelEn: 'Executive',
    descVi: 'A4 · Viền mảnh · Bảng sắc nét · Tiêu đề xanh navy',
    descEn: 'Board-ready styling with crisp tables & accent bar',
    patch: {
      paperSize: 'A4',
      orientation: 'portrait',
      marginsCm: { top: 2.2, bottom: 2.0, left: 2.2, right: 2.2 },
      fontId: 'roboto',
      fontSizePt: 10.5,
      lineSpacing: 1.42,
      paragraphSpacePt: 6,
      firstLineIndentCm: 0,
      justifyBody: true,
      pageNumberPosition: 'footer_right',
      pageNumberFormat: 'trang_of_total',
      differentFirstPage: false,
      accentColor: '#0f766e',
      borderStyle: 'thin',
    },
  },
];

export const DEFAULT_WORD_TO_PDF_OPTIONS: WordToPdfOptions = {
  preset: 'standard',
  paperSize: 'A4',
  orientation: 'portrait',
  marginsCm: { top: 2.0, bottom: 2.0, left: 2.2, right: 2.0 },
  fontId: 'inter',
  fontSizePt: 11,
  lineSpacing: 1.45,
  paragraphSpacePt: 6,
  firstLineIndentCm: 0,
  justifyBody: true,
  collapseBlankLines: true,
  keepHeadingsWithNext: true,
  preventSplitBlocks: true,
  repeatTableHeader: true,
  polishTables: true,
  fitImagesToPage: true,
  normalizeFonts: true,
  trimEdgeWhitespace: true,
  headerText: '',
  footerText: '',
  pageNumberFormat: 'page_of_total',
  pageNumberPosition: 'footer_right',
  pageNumberStartAt: 1,
  differentFirstPage: false,
  watermarkText: '',
  borderStyle: 'none',
  accentColor: '#2563eb',
  quality: 'high',
};

export interface PaginatedPageData {
  index: number; // 0-based
  html: string;
  usedPx: number;
  capacityPx: number;
  fillPct: number; // 0..100
  blockCount: number;
}

export interface PaginationStats {
  totalPages: number;
  avgFillPct: number;
  lastPageFillPct: number;
  hasSparseLastPage: boolean;
  wordCount: number;
  imageCount: number;
  tableCount: number;
  headingCount: number;
  removedBlankCount: number;
  pageWidthMm: number;
  pageHeightMm: number;
  pageWidthPx: number;
  pageHeightPx: number;
  contentWidthPx: number;
  contentHeightPx: number;
}

export interface PaginatedDocumentResult {
  pages: PaginatedPageData[];
  stats: PaginationStats;
  optimizedHtml: string;
}

export const PX_PER_MM = 96 / 25.4; // CSS 96 DPI standard
export const MM_PER_CM = 10;

export function getPaperDimensionsMm(
  paperSize: WordToPdfPaperSize,
  orientation: WordToPdfOrientation
): { widthMm: number; heightMm: number } {
  const base =
    paperSize === 'Letter'
      ? { w: 215.9, h: 279.4 }
      : paperSize === 'A5'
      ? { w: 148, h: 210 }
      : { w: 210, h: 297 };
  return orientation === 'landscape'
    ? { widthMm: base.h, heightMm: base.w }
    : { widthMm: base.w, heightMm: base.h };
}

function toRoman(num: number): string {
  const pairs: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let n = Math.max(1, num);
  let res = '';
  for (const [val, sym] of pairs) {
    while (n >= val) {
      res += sym;
      n -= val;
    }
  }
  return res;
}

export function formatPageNumberLabel(
  pageNumber: number,
  totalPages: number,
  format: WordToPdfPageNumFormat
): string {
  if (format === 'arabic') return String(pageNumber);
  if (format === 'roman_lower') return toRoman(pageNumber).toLowerCase();
  if (format === 'roman_upper') return toRoman(pageNumber);
  if (format === 'trang_of_total') return `Trang ${pageNumber} / ${totalPages}`;
  return `${pageNumber} / ${totalPages}`;
}

export function markdownToCleanHtml(md: string): string {
  const escapeHtml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const inline = (s: string) =>
    escapeHtml(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inUl = false;
  let inOl = false;
  let tableRows: string[] = [];

  const flushLists = () => {
    if (inUl) {
      out.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      out.push('</ol>');
      inOl = false;
    }
  };

  const flushTable = () => {
    if (tableRows.length === 0) return;
    const parsedRows = tableRows
      .filter((r) => !/^\|\s*[-:|\s]+\|$/.test(r.trim()))
      .map((r) =>
        r
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((cell) => inline(cell.trim()))
      );
    if (parsedRows.length > 0) {
      out.push('<table><thead><tr>');
      parsedRows[0].forEach((c) => out.push(`<th>${c}</th>`));
      out.push('</tr></thead><tbody>');
      parsedRows.slice(1).forEach((row) => {
        out.push('<tr>');
        row.forEach((c) => out.push(`<td>${c}</td>`));
        out.push('</tr>');
      });
      out.push('</tbody></table>');
    }
    tableRows = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith('|') && line.endsWith('|')) {
      flushLists();
      tableRows.push(line);
      continue;
    } else {
      flushTable();
    }

    if (!line) {
      flushLists();
      continue;
    }
    if (line === '---page---' || line === '[PAGE_BREAK]') {
      flushLists();
      out.push('<div class="word-page-break"></div>');
      continue;
    }
    if (/^-{3,}$/.test(line)) {
      flushLists();
      out.push('<hr />');
      continue;
    }
    const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      flushLists();
      const lvl = hMatch[1].length;
      out.push(`<h${lvl}>${inline(hMatch[2])}</h${lvl}>`);
      continue;
    }
    if (line.startsWith('> ')) {
      flushLists();
      out.push(`<blockquote>${inline(line.slice(2))}</blockquote>`);
      continue;
    }
    const ulMatch = line.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      if (inOl) {
        out.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        out.push('<ul>');
        inUl = true;
      }
      out.push(`<li>${inline(ulMatch[1])}</li>`);
      continue;
    }
    const olMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (olMatch) {
      if (inUl) {
        out.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        out.push('<ol>');
        inOl = true;
      }
      out.push(`<li>${inline(olMatch[1])}</li>`);
      continue;
    }
    flushLists();
    out.push(`<p>${inline(line)}</p>`);
  }
  flushLists();
  flushTable();
  return out.join('\n') || '<p></p>';
}

/**
 * Loads .docx, .doc (HTML), .html, .htm, .md, or .txt into clean HTML preserving
 * tables, headings, lists, alignment hints, and embedded images.
 */
export async function loadWordSourceFileToHtml(file: File): Promise<{ html: string; title: string; warnings: string[] }> {
  const lower = file.name.toLowerCase();
  const baseTitle = file.name.replace(/\.(docx|doc|html|htm|md|markdown|txt)$/i, '').trim() || 'Tài liệu';

  if (lower.endsWith('.docx')) {
    const buffer = await file.arrayBuffer();
    const res = await mammoth.convertToHtml(
      { arrayBuffer: buffer },
      {
        styleMap: [
          "p[style-name='Title'] => h1:fresh",
          "p[style-name='Subtitle'] => p.vpdf-subtitle:fresh",
          "p[style-name='Eyebrow'] => p.vpdf-eyebrow:fresh",
          "p[style-name='Kicker'] => p.vpdf-eyebrow:fresh",
          "p[style-name='Lead'] => p.vpdf-lead:fresh",
          "p[style-name='Caption'] => p.vpdf-caption:fresh",
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh",
          "p[style-name='Heading 3'] => h3:fresh",
          "p[style-name='Heading 4'] => h4:fresh",
          "p[style-name='Heading 5'] => h4:fresh",
          "p[style-name='Heading 6'] => h4:fresh",
          "p[style-name='Quote'] => blockquote:fresh",
          "p[style-name='Intense Quote'] => blockquote:fresh",
          "r[style-name='Strong'] => strong",
        ],
        convertImage: mammoth.images.imgElement((image) =>
          image.read('base64').then((imageBuffer) => ({
            src: `data:${image.contentType};base64,${imageBuffer}`,
          }))
        ),
      }
    );
    const warnings = (res.messages || [])
      .filter((m) => m.type === 'warning')
      .map((m) => m.message.trim())
      // Custom Word styles (e.g. Eyebrow, Kicker, Callout) still preserve full text;
      // hide noisy parser notes so users aren't misled into thinking the file is broken.
      .filter((msg) => !/^Unrecognised\s+(paragraph|run|table|character|numbering)\s+style:/i.test(msg))
      .slice(0, 5);
    return { html: res.value || '<p></p>', title: baseTitle, warnings };
  }

  const text = await file.text();
  if (lower.endsWith('.html') || lower.endsWith('.htm') || lower.endsWith('.doc')) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'text/html');
    const bodyHtml = doc.body?.innerHTML?.trim();
    if (bodyHtml && !lower.endsWith('.doc')) {
      return { html: bodyHtml, title: baseTitle, warnings: [] };
    }
    if (bodyHtml && /<(p|div|table|h1|h2|br)\b/i.test(bodyHtml)) {
      return { html: bodyHtml, title: baseTitle, warnings: [] };
    }
    return { html: markdownToCleanHtml(text), title: baseTitle, warnings: [] };
  }

  return { html: markdownToCleanHtml(text), title: baseTitle, warnings: [] };
}

function isEmptySpacerNode(el: HTMLElement): boolean {
  const tag = el.tagName.toUpperCase();
  if (tag !== 'P' && tag !== 'DIV' && tag !== 'SPAN') return false;
  if (el.classList.contains('word-page-break') || el.classList.contains('word-section-break')) return false;
  if (el.querySelector('img, table, svg, hr, canvas, iframe, .word-page-break, .word-section-break')) return false;
  const txt = (el.textContent || '').replace(/[\u00a0\u200b\s]+/g, '');
  return txt.length === 0;
}

function isManualBreakNode(el: HTMLElement): boolean {
  if (el.classList.contains('word-page-break') || el.classList.contains('word-section-break')) return true;
  const style = (el.getAttribute('style') || '').toLowerCase();
  if (style.includes('page-break-before: always') || style.includes('page-break-before:always')) return true;
  if (style.includes('break-before: page') || style.includes('break-before:page')) return true;
  return false;
}

function isHeadingTag(tag: string): boolean {
  return tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4';
}

function sanitizeDomTree(root: HTMLElement): void {
  root.querySelectorAll('script, style, meta, link, iframe, object, embed').forEach((n) => n.remove());
  root.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
      } else if ((name === 'href' || name === 'src') && attr.value.trim().toLowerCase().startsWith('javascript:')) {
        el.removeAttribute(attr.name);
      }
    });
  });
}

function optimizeNodeHtml(rawHtml: string, opts: WordToPdfOptions): {
  nodes: HTMLElement[];
  removedBlankCount: number;
  wordCount: number;
  imageCount: number;
  tableCount: number;
  headingCount: number;
} {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml || '<p></p>', 'text/html');
  sanitizeDomTree(doc.body);

  // Strip live VinaDoc editor pagination artifacts so PDF export always repaginates cleanly
  doc.body.querySelectorAll('.word-page-break, .word-section-break').forEach((node) => {
    const pb = node as HTMLElement;
    pb.style.removeProperty('margin-top');
    pb.style.removeProperty('margin-bottom');
  });
  doc.body.querySelectorAll('[data-auto-page-push="1"]').forEach((node) => {
    const pushed = node as HTMLElement;
    const origMt = pushed.getAttribute('data-orig-mt');
    if (origMt) pushed.style.marginTop = origMt;
    else pushed.style.removeProperty('margin-top');
    pushed.removeAttribute('data-auto-page-push');
    pushed.removeAttribute('data-orig-mt');
  });
  doc.body.querySelectorAll('[data-auto-cell-push="1"]').forEach((node) => {
    const cell = node as HTMLElement;
    const origPt = cell.getAttribute('data-orig-pt');
    if (origPt) cell.style.paddingTop = origPt;
    else cell.style.removeProperty('padding-top');
    cell.removeAttribute('data-auto-cell-push');
    cell.removeAttribute('data-orig-pt');
  });
  doc.body.querySelectorAll('[data-auto-line-push="1"]').forEach((node) => {
    node.remove();
  });

  let removedBlankCount = 0;

  // Unwrap single outer wrapper divs cleanly if they contain block elements
  const flattenChildren = (parent: Element): HTMLElement[] => {
    const out: HTMLElement[] = [];
    Array.from(parent.childNodes).forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
        if (txt) {
          const p = doc.createElement('p');
          p.textContent = txt;
          out.push(p);
        }
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as HTMLElement;
      const tag = el.tagName.toUpperCase();
      if (tag === 'BR') {
        const spacer = doc.createElement('p');
        spacer.innerHTML = '&nbsp;';
        out.push(spacer);
        return;
      }
      if (
        tag === 'DIV' &&
        !isManualBreakNode(el) &&
        !el.classList.contains('word-diagram-block') &&
        !el.classList.contains('word-chart-figure') &&
        el.querySelector(':scope > p, :scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > table, :scope > ul, :scope > ol, :scope > div, :scope > blockquote')
      ) {
        out.push(...flattenChildren(el));
        return;
      }
      out.push(el);
    });
    return out;
  };

  let rawBlocks = flattenChildren(doc.body);

  // Clean whitespace / duplicate blank paragraphs
  const cleaned: HTMLElement[] = [];
  let prevWasBlank = false;
  for (const el of rawBlocks) {
    if (isEmptySpacerNode(el)) {
      if (opts.collapseBlankLines) {
        removedBlankCount++;
        continue;
      }
      if (prevWasBlank) {
        removedBlankCount++;
        continue;
      }
      prevWasBlank = true;
      cleaned.push(el);
      continue;
    }
    prevWasBlank = false;
    cleaned.push(el);
  }

  // Normalize styles inside every block
  let imageCount = 0;
  let tableCount = 0;
  let headingCount = 0;
  const wordTextParts: string[] = [];

  for (const el of cleaned) {
    const tag = el.tagName.toUpperCase();
    wordTextParts.push(el.textContent || '');
    if (isHeadingTag(tag)) headingCount++;
    if (tag === 'TABLE') tableCount++;
    if (tag === 'IMG') imageCount++;
    imageCount += el.querySelectorAll('img').length;
    tableCount += el.querySelectorAll('table').length;

    if (opts.normalizeFonts) {
      el.style.removeProperty('font-family');
      el.querySelectorAll<HTMLElement>('[style]').forEach((child) => {
        child.style.removeProperty('font-family');
        if (child.tagName.toUpperCase() !== 'H1' && child.tagName.toUpperCase() !== 'H2' && child.tagName.toUpperCase() !== 'H3') {
          child.style.removeProperty('font-size');
        }
        child.style.removeProperty('line-height');
        child.style.removeProperty('background');
        child.style.removeProperty('background-color');
      });
    }

    if (opts.trimEdgeWhitespace && (tag === 'P' || tag === 'LI')) {
      const first = el.firstChild;
      if (first && first.nodeType === Node.TEXT_NODE && first.textContent) {
        first.textContent = first.textContent.replace(/^\s+/, '');
      }
    }

    // Apply justify / indent hints on body paragraphs only (not headings, signatures, centered lines, tables)
    if (
      tag === 'P' &&
      !el.classList.contains('vpdf-subtitle') &&
      !el.classList.contains('vpdf-eyebrow') &&
      !el.classList.contains('vpdf-lead') &&
      !el.classList.contains('vpdf-caption')
    ) {
      const existingAlign = (el.style.textAlign || el.getAttribute('align') || '').toLowerCase();
      const hasCenteredChild = existingAlign === 'center' || existingAlign === 'right';
      const txtLen = (el.textContent || '').trim().length;
      if (opts.justifyBody && !hasCenteredChild && txtLen >= 40) {
        el.style.textAlign = 'justify';
      }
      if (opts.firstLineIndentCm > 0 && !hasCenteredChild && txtLen >= 25 && !el.querySelector('img, table')) {
        el.style.textIndent = `${opts.firstLineIndentCm}cm`;
      } else if (opts.firstLineIndentCm === 0) {
        el.style.removeProperty('text-indent');
      }
    }

    if (opts.fitImagesToPage) {
      const imgs = tag === 'IMG' ? [el] : Array.from(el.querySelectorAll<HTMLElement>('img'));
      imgs.forEach((img) => {
        img.style.maxWidth = '100%';
        img.style.height = 'auto';
        if (!img.style.display) {
          img.style.display = 'block';
        }
        img.style.margin = img.style.margin || '6px auto';
        img.removeAttribute('height');
      });
    }

    if (opts.polishTables) {
      const tables = tag === 'TABLE' ? [el] : Array.from(el.querySelectorAll<HTMLElement>('table'));
      tables.forEach((tbl) => {
        tbl.setAttribute('data-vpdf-table', '1');
        tbl.style.width = '100%';
        tbl.style.borderCollapse = 'collapse';
        tbl.style.tableLayout = 'auto';
        // Convert first row to thead if no thead exists so repeatTableHeader works nicely
        if (!tbl.querySelector('thead')) {
          const rows = Array.from(tbl.querySelectorAll('tr'));
          if (rows.length >= 2) {
            const firstRow = rows[0];
            const looksHeader =
              firstRow.querySelector('th') ||
              firstRow.querySelector('strong, b') ||
              rows.length >= 3;
            if (looksHeader && !firstRow.querySelector('td[rowspan], th[rowspan]')) {
              const thead = doc.createElement('thead');
              thead.appendChild(firstRow);
              tbl.insertBefore(thead, tbl.firstChild);
            }
          }
        }
      });
    }
  }

  const wordCount = wordTextParts
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    nodes: cleaned,
    removedBlankCount,
    wordCount,
    imageCount,
    tableCount,
    headingCount,
  };
}

/**
 * Generates crisp CSS scoped to `.vpdf-page-content` matching user optimization options.
 */
export function buildWordToPdfScopedCss(opts: WordToPdfOptions): string {
  const fontCss = opts.customFontCss || WORD_TO_PDF_FONTS[opts.fontId].css;
  const accent = /^#[0-9a-fA-F]{6}$/.test(opts.accentColor) ? opts.accentColor : '#2563eb';
  const isSerif = opts.fontId === 'times' || opts.fontId === 'georgia';
  const headerBg = opts.preset === 'executive' ? `${accent}14` : '#f1f5f9';
  const headerBorder = opts.preset === 'executive' ? accent : '#cbd5e1';

  return `
    .vpdf-page-content {
      font-family: ${fontCss};
      font-size: ${opts.fontSizePt}pt;
      line-height: ${opts.lineSpacing};
      color: #0f172a;
      word-break: break-word;
      overflow-wrap: break-word;
      -webkit-font-smoothing: antialiased;
    }
    .vpdf-page-content > *:first-child { margin-top: 0 !important; }
    .vpdf-page-content p {
      margin: 0 0 ${opts.paragraphSpacePt}pt 0;
      text-align: ${opts.justifyBody ? 'justify' : 'left'};
      orphans: 3;
      widows: 3;
    }
    .vpdf-page-content p.vpdf-subtitle {
      text-align: center;
      color: #475569;
      font-style: italic;
      margin-bottom: ${Math.max(8, opts.paragraphSpacePt + 4)}pt;
    }
    .vpdf-page-content p.vpdf-eyebrow {
      font-size: ${Math.max(7.5, Math.round(opts.fontSizePt * 0.78 * 10) / 10)}pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: ${accent};
      text-align: left;
      text-indent: 0;
      margin: 8pt 0 2pt 0;
      page-break-after: avoid;
      break-after: avoid;
    }
    .vpdf-page-content p.vpdf-lead {
      font-size: ${Math.round(opts.fontSizePt * 1.1 * 10) / 10}pt;
      color: #334155;
      line-height: 1.5;
      text-align: left;
      text-indent: 0;
      margin: 0 0 ${Math.max(8, opts.paragraphSpacePt + 2)}pt 0;
    }
    .vpdf-page-content p.vpdf-caption {
      font-size: ${Math.max(8, Math.round(opts.fontSizePt * 0.85 * 10) / 10)}pt;
      color: #475569;
      font-style: italic;
      text-align: center;
      text-indent: 0;
      margin: 2pt 0 ${Math.max(6, opts.paragraphSpacePt)}pt 0;
    }
    .vpdf-page-content h1 {
      font-size: ${Math.round(opts.fontSizePt * 1.48 * 10) / 10}pt;
      font-weight: 700;
      color: ${opts.preset === 'nd30' || opts.preset === 'thesis' ? '#0f172a' : accent};
      line-height: 1.25;
      margin: 12pt 0 6pt 0;
      text-align: ${opts.preset === 'nd30' ? 'center' : 'left'};
      ${opts.preset === 'executive' ? `border-bottom: 1.5px solid ${accent}; padding-bottom: 4pt;` : ''}
      page-break-after: avoid;
      break-after: avoid;
    }
    .vpdf-page-content h2 {
      font-size: ${Math.round(opts.fontSizePt * 1.24 * 10) / 10}pt;
      font-weight: 700;
      color: ${opts.preset === 'nd30' || opts.preset === 'thesis' ? '#0f172a' : '#1e293b'};
      line-height: 1.3;
      margin: 11pt 0 5pt 0;
      ${opts.preset === 'executive' ? `border-left: 3px solid ${accent}; padding-left: 7pt;` : ''}
      page-break-after: avoid;
      break-after: avoid;
    }
    .vpdf-page-content h3 {
      font-size: ${Math.round(opts.fontSizePt * 1.09 * 10) / 10}pt;
      font-weight: 700;
      color: #1e293b;
      line-height: 1.32;
      margin: 9pt 0 4pt 0;
      page-break-after: avoid;
      break-after: avoid;
    }
    .vpdf-page-content h4 {
      font-size: ${opts.fontSizePt}pt;
      font-weight: 700;
      font-style: italic;
      color: #334155;
      margin: 7pt 0 3pt 0;
    }
    .vpdf-page-content ul, .vpdf-page-content ol {
      margin: 0 0 ${opts.paragraphSpacePt}pt 0;
      padding-left: ${isSerif ? '22pt' : '19pt'};
    }
    .vpdf-page-content ul { list-style-type: disc; }
    .vpdf-page-content ol { list-style-type: decimal; }
    .vpdf-page-content li {
      margin: 0 0 2.5pt 0;
      text-align: ${opts.justifyBody ? 'justify' : 'left'};
    }
    .vpdf-page-content li > p { margin: 0; }
    .vpdf-page-content blockquote {
      margin: 7pt 0;
      padding: 6pt 10pt;
      border-left: 3px solid ${accent};
      background: #f8fafc;
      color: #334155;
      font-style: italic;
    }
    .vpdf-page-content pre, .vpdf-page-content code {
      font-family: "JetBrains Mono", "Consolas", monospace;
      font-size: ${Math.max(8, opts.fontSizePt - 1.5)}pt;
    }
    .vpdf-page-content pre {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 7pt 9pt;
      overflow-x: hidden;
      white-space: pre-wrap;
      margin: 6pt 0;
    }
    .vpdf-page-content code {
      background: #f1f5f9;
      padding: 0 3pt;
      border-radius: 2px;
    }
    .vpdf-page-content pre code { background: transparent; padding: 0; }
    .vpdf-page-content hr {
      border: 0;
      border-top: 1px solid #cbd5e1;
      margin: 10pt 0;
    }
    .vpdf-page-content img {
      max-width: 100%;
      height: auto;
      display: block;
      margin: 6pt auto;
    }
    .vpdf-page-content table {
      width: 100%;
      border-collapse: collapse;
      margin: 7pt 0 9pt 0;
      font-size: ${Math.max(8.5, opts.fontSizePt - 0.8)}pt;
      line-height: 1.32;
    }
    .vpdf-page-content th, .vpdf-page-content td {
      border: 0.75pt solid #cbd5e1;
      padding: ${opts.polishTables ? '4.5pt 6.5pt' : '3pt 5pt'};
      vertical-align: top;
      text-align: left;
    }
    .vpdf-page-content th {
      background: ${headerBg};
      border-bottom: 1.25pt solid ${headerBorder};
      font-weight: 700;
      color: #0f172a;
    }
    .vpdf-page-content thead th p, .vpdf-page-content td p {
      margin: 0 !important;
      text-indent: 0 !important;
    }
    .vpdf-page-content tbody tr:nth-child(even) td {
      background: ${opts.polishTables ? '#f8fafc' : 'transparent'};
    }
    .vpdf-page-content a {
      color: ${accent};
      text-decoration: underline;
    }
    .vpdf-page-content strong, .vpdf-page-content b { font-weight: 700; }
    .vpdf-page-content em, .vpdf-page-content i { font-style: italic; }
  `;
}

/**
 * Measures real rendered block heights offscreen and packs them into crisp,
 * balanced PDF pages without slicing lines, headings, images, or table rows.
 */
export function paginateWordHtml(
  rawHtml: string,
  opts: WordToPdfOptions
): PaginatedDocumentResult {
  const { widthMm, heightMm } = getPaperDimensionsMm(opts.paperSize, opts.orientation);
  const mTopMm = opts.marginsCm.top * MM_PER_CM;
  const mBottomMm = opts.marginsCm.bottom * MM_PER_CM;
  const mLeftMm = opts.marginsCm.left * MM_PER_CM;
  const mRightMm = opts.marginsCm.right * MM_PER_CM;

  const pageWidthPx = Math.round(widthMm * PX_PER_MM);
  const pageHeightPx = Math.round(heightMm * PX_PER_MM);
  const contentWidthPx = Math.max(180, Math.round((widthMm - mLeftMm - mRightMm) * PX_PER_MM));
  // Reserve slight breathing buffer (4px) so borders/descenders never touch footer
  const contentHeightPx = Math.max(180, Math.round((heightMm - mTopMm - mBottomMm) * PX_PER_MM) - 4);

  const optimized = optimizeNodeHtml(rawHtml, opts);
  const optimizedHtml = optimized.nodes.map((n) => n.outerHTML).join('\n');

  // Create isolated offscreen stage with exact scoped CSS
  const stageHost = document.createElement('div');
  stageHost.style.position = 'fixed';
  stageHost.style.left = '-14000px';
  stageHost.style.top = '0';
  stageHost.style.width = `${contentWidthPx}px`;
  stageHost.style.visibility = 'hidden';
  stageHost.style.pointerEvents = 'none';
  stageHost.style.background = '#ffffff';

  const styleEl = document.createElement('style');
  styleEl.textContent = buildWordToPdfScopedCss(opts);
  stageHost.appendChild(styleEl);

  const pageBox = document.createElement('div');
  pageBox.className = 'vpdf-page-content';
  pageBox.style.width = `${contentWidthPx}px`;
  pageBox.style.display = 'flow-root';
  stageHost.appendChild(pageBox);
  document.body.appendChild(stageHost);

  const measureCurrentHeight = () => {
    const h = pageBox.getBoundingClientRect().height;
    return Number.isFinite(h) ? h : 0;
  };

  const pages: PaginatedPageData[] = [];
  let blockCount = 0;

  const commitPage = () => {
    const usedPx = Math.min(contentHeightPx, Math.round(measureCurrentHeight()));
    const html = pageBox.innerHTML.trim();
    if (!html && pages.length > 0 && blockCount === 0) return;
    pages.push({
      index: pages.length,
      html: html || '<p>&nbsp;</p>',
      usedPx,
      capacityPx: contentHeightPx,
      fillPct: Math.min(100, Math.round((usedPx / contentHeightPx) * 100)),
      blockCount,
    });
    pageBox.innerHTML = '';
    blockCount = 0;
  };

  // Clone element into DOM inside pageBox and check whether it fits
  const tryAppendElement = (el: HTMLElement): boolean => {
    const clone = el.cloneNode(true) as HTMLElement;
    pageBox.appendChild(clone);
    const fits = measureCurrentHeight() <= contentHeightPx;
    if (!fits) {
      pageBox.removeChild(clone);
    } else {
      blockCount++;
    }
    return fits;
  };

  const placeTableSmart = (tableEl: HTMLElement) => {
    if (tryAppendElement(tableEl)) return;

    const thead = tableEl.querySelector(':scope > thead');
    const tbody = tableEl.querySelector(':scope > tbody');
    const rawRows = tbody
      ? Array.from(tbody.querySelectorAll(':scope > tr'))
      : Array.from(tableEl.querySelectorAll(':scope > tr'));

    if (rawRows.length <= 1) {
      // Single-row or tiny table: push to fresh page if current isn't empty
      if (blockCount > 0) commitPage();
      const clone = tableEl.cloneNode(true) as HTMLElement;
      pageBox.appendChild(clone);
      blockCount++;
      return;
    }

    // Build chunked sub-tables row-by-row repeating header
    const makeShellTable = () => {
      const tbl = document.createElement('table');
      Array.from(tableEl.attributes).forEach((a) => tbl.setAttribute(a.name, a.value));
      if (thead && opts.repeatTableHeader) {
        tbl.appendChild(thead.cloneNode(true));
      }
      const tb = document.createElement('tbody');
      tbl.appendChild(tb);
      return { tbl, tb };
    };

    let rowIdx = 0;
    while (rowIdx < rawRows.length) {
      const { tbl, tb } = makeShellTable();
      // Always include first header row only on first chunk if not using thead repetition
      const includeFirstAsHeader = !thead && opts.repeatTableHeader && rowIdx > 0;
      if (includeFirstAsHeader) {
        const fakeHead = document.createElement('thead');
        fakeHead.appendChild(rawRows[0].cloneNode(true));
        tbl.insertBefore(fakeHead, tb);
      }

      pageBox.appendChild(tbl);
      let addedRows = 0;

      while (rowIdx < rawRows.length) {
        const rClone = rawRows[rowIdx].cloneNode(true) as HTMLElement;
        tb.appendChild(rClone);
        if (measureCurrentHeight() <= contentHeightPx) {
          addedRows++;
          rowIdx++;
        } else {
          tb.removeChild(rClone);
          break;
        }
      }

      if (addedRows === 0) {
        pageBox.removeChild(tbl);
        if (blockCount > 0) {
          commitPage();
          continue;
        }
        // Row itself is taller than a full page: force it on this page to avoid infinite loop
        const forced = makeShellTable();
        forced.tb.appendChild(rawRows[rowIdx].cloneNode(true));
        pageBox.appendChild(forced.tbl);
        blockCount++;
        rowIdx++;
        if (rowIdx < rawRows.length) commitPage();
      } else {
        blockCount++;
        if (rowIdx < rawRows.length) {
          commitPage();
        }
      }
    }
  };

  const placeListSmart = (listEl: HTMLElement) => {
    if (tryAppendElement(listEl)) return;
    const items = Array.from(listEl.children).filter((c) => c.tagName.toUpperCase() === 'LI') as HTMLElement[];
    if (items.length <= 1) {
      if (blockCount > 0) commitPage();
      pageBox.appendChild(listEl.cloneNode(true));
      blockCount++;
      return;
    }

    let idx = 0;
    let startNumber = Number(listEl.getAttribute('start') || '1') || 1;
    while (idx < items.length) {
      const chunkList = document.createElement(listEl.tagName.toLowerCase());
      if (listEl.tagName.toUpperCase() === 'OL') {
        chunkList.setAttribute('start', String(startNumber));
      }
      pageBox.appendChild(chunkList);
      let added = 0;
      while (idx < items.length) {
        const liClone = items[idx].cloneNode(true) as HTMLElement;
        chunkList.appendChild(liClone);
        if (measureCurrentHeight() <= contentHeightPx) {
          added++;
          idx++;
          startNumber++;
        } else {
          chunkList.removeChild(liClone);
          break;
        }
      }
      if (added === 0) {
        pageBox.removeChild(chunkList);
        if (blockCount > 0) {
          commitPage();
          continue;
        }
        chunkList.appendChild(items[idx].cloneNode(true));
        pageBox.appendChild(chunkList);
        blockCount++;
        idx++;
        startNumber++;
        if (idx < items.length) commitPage();
      } else {
        blockCount++;
        if (idx < items.length) commitPage();
      }
    }
  };

  try {
    const queue = optimized.nodes;
    for (let i = 0; i < queue.length; i++) {
      const el = queue[i];
      const tag = el.tagName.toUpperCase();

      if (isManualBreakNode(el)) {
        if (blockCount > 0) commitPage();
        continue;
      }

      // Keep headings and eyebrow labels glued to the following content block (anti-orphan heading protection!)
      if (
        opts.keepHeadingsWithNext &&
        (isHeadingTag(tag) || el.classList.contains('vpdf-eyebrow')) &&
        i + 1 < queue.length
      ) {
        const nextEl = queue[i + 1];
        if (!isManualBreakNode(nextEl) && blockCount > 0) {
          const hClone = el.cloneNode(true) as HTMLElement;
          const nextClone = nextEl.cloneNode(true) as HTMLElement;
          pageBox.appendChild(hClone);
          const headingFitsAlone = measureCurrentHeight() <= contentHeightPx;
          if (!headingFitsAlone) {
            pageBox.removeChild(hClone);
            commitPage();
          } else {
            // Check if heading + start of next block fits (for short next blocks, require full fit; for long tables/lists, allow heading + ~120px)
            const nextTag = nextEl.tagName.toUpperCase();
            if (nextTag === 'TABLE' || nextTag === 'UL' || nextTag === 'OL') {
              const afterHeadingH = measureCurrentHeight();
              if (contentHeightPx - afterHeadingH < Math.min(95, contentHeightPx * 0.14)) {
                pageBox.removeChild(hClone);
                commitPage();
              } else {
                pageBox.removeChild(hClone);
              }
            } else {
              pageBox.appendChild(nextClone);
              const pairFits = measureCurrentHeight() <= contentHeightPx;
              pageBox.removeChild(nextClone);
              pageBox.removeChild(hClone);
              if (!pairFits) {
                commitPage();
              }
            }
          }
        }
      }

      if (tag === 'TABLE' && opts.preventSplitBlocks) {
        placeTableSmart(el);
        continue;
      }

      if ((tag === 'UL' || tag === 'OL') && opts.preventSplitBlocks) {
        placeListSmart(el);
        continue;
      }

      if (tryAppendElement(el)) continue;

      // Does not fit on current page: move cleanly to next page!
      if (blockCount > 0) {
        commitPage();
        if (tryAppendElement(el)) continue;
      }

      // Single block is taller than an entire blank page: clamp images or allow overflow safely
      const clone = el.cloneNode(true) as HTMLElement;
      if (clone.tagName.toUpperCase() === 'IMG') {
        clone.style.maxHeight = `${contentHeightPx - 8}px`;
        clone.style.width = 'auto';
      } else {
        clone.querySelectorAll<HTMLElement>('img').forEach((im) => {
          im.style.maxHeight = `${Math.max(120, contentHeightPx - 48)}px`;
          im.style.width = 'auto';
        });
      }
      pageBox.appendChild(clone);
      blockCount++;
    }

    if (blockCount > 0 || pages.length === 0) {
      commitPage();
    }
  } finally {
    stageHost.remove();
  }

  const totalPages = pages.length;
  const avgFillPct =
    totalPages > 0 ? Math.round(pages.reduce((s, p) => s + p.fillPct, 0) / totalPages) : 0;
  const lastPageFillPct = totalPages > 0 ? pages[totalPages - 1].fillPct : 0;
  const hasSparseLastPage = totalPages >= 2 && lastPageFillPct > 0 && lastPageFillPct <= 24;

  return {
    pages,
    optimizedHtml,
    stats: {
      totalPages,
      avgFillPct,
      lastPageFillPct,
      hasSparseLastPage,
      wordCount: optimized.wordCount,
      imageCount: optimized.imageCount,
      tableCount: optimized.tableCount,
      headingCount: optimized.headingCount,
      removedBlankCount: optimized.removedBlankCount,
      pageWidthMm: widthMm,
      pageHeightMm: heightMm,
      pageWidthPx,
      pageHeightPx,
      contentWidthPx,
      contentHeightPx,
    },
  };
}

/**
 * Searches gentle spacing/font adjustments to eliminate a sparse trailing page
 * or fit neatly into a desired target page count.
 */
export function findBalancedWordToPdfOptions(
  rawHtml: string,
  baseOpts: WordToPdfOptions,
  targetPages?: number
): { opts: WordToPdfOptions; result: PaginatedDocumentResult; improved: boolean } {
  const baseline = paginateWordHtml(rawHtml, baseOpts);
  const desired = targetPages && targetPages >= 1
    ? targetPages
    : baseline.stats.hasSparseLastPage
    ? Math.max(1, baseline.stats.totalPages - 1)
    : baseline.stats.totalPages;

  if (baseline.stats.totalPages <= desired && !baseline.stats.hasSparseLastPage && !targetPages) {
    return { opts: baseOpts, result: baseline, improved: false };
  }

  const candidates: Partial<WordToPdfOptions>[] = [
    { lineSpacing: Math.max(1.2, Number((baseOpts.lineSpacing - 0.08).toFixed(2))) },
    {
      lineSpacing: Math.max(1.18, Number((baseOpts.lineSpacing - 0.12).toFixed(2))),
      paragraphSpacePt: Math.max(3, baseOpts.paragraphSpacePt - 2),
    },
    {
      lineSpacing: Math.max(1.16, Number((baseOpts.lineSpacing - 0.15).toFixed(2))),
      paragraphSpacePt: Math.max(2, baseOpts.paragraphSpacePt - 2),
      fontSizePt: Math.max(9, Number((baseOpts.fontSizePt - 0.5).toFixed(1))),
    },
    {
      lineSpacing: Math.max(1.14, Number((baseOpts.lineSpacing - 0.18).toFixed(2))),
      paragraphSpacePt: Math.max(2, baseOpts.paragraphSpacePt - 3),
      fontSizePt: Math.max(8.5, Number((baseOpts.fontSizePt - 1).toFixed(1))),
      marginsCm: {
        top: Math.max(1.2, Number((baseOpts.marginsCm.top - 0.3).toFixed(2))),
        bottom: Math.max(1.2, Number((baseOpts.marginsCm.bottom - 0.3).toFixed(2))),
        left: Math.max(1.2, Number((baseOpts.marginsCm.left - 0.3).toFixed(2))),
        right: Math.max(1.2, Number((baseOpts.marginsCm.right - 0.3).toFixed(2))),
      },
    },
    {
      lineSpacing: Math.max(1.12, Number((baseOpts.lineSpacing - 0.22).toFixed(2))),
      paragraphSpacePt: Math.max(1, baseOpts.paragraphSpacePt - 4),
      fontSizePt: Math.max(8.5, Number((baseOpts.fontSizePt - 1.5).toFixed(1))),
      marginsCm: {
        top: Math.max(1.1, Number((baseOpts.marginsCm.top - 0.5).toFixed(2))),
        bottom: Math.max(1.1, Number((baseOpts.marginsCm.bottom - 0.5).toFixed(2))),
        left: Math.max(1.1, Number((baseOpts.marginsCm.left - 0.5).toFixed(2))),
        right: Math.max(1.1, Number((baseOpts.marginsCm.right - 0.5).toFixed(2))),
      },
    },
  ];

  for (const patch of candidates) {
    const trialOpts: WordToPdfOptions = { ...baseOpts, ...patch };
    const trialRes = paginateWordHtml(rawHtml, trialOpts);
    if (trialRes.stats.totalPages <= desired) {
      return { opts: trialOpts, result: trialRes, improved: true };
    }
  }

  return { opts: baseOpts, result: baseline, improved: false };
}

/**
 * Exports exact paginated pages into a crisp multi-page PDF.
 * Headers, footers, watermarks, borders & Vietnamese page numbers are rendered
 * natively in HTML before capture so diacritics remain 100% sharp.
 */
export async function exportPaginatedPagesToPdf(
  title: string,
  paginated: PaginatedDocumentResult,
  opts: WordToPdfOptions,
  onProgress?: (current: number, total: number) => void,
  config?: ExportPaginatedPdfConfig
): Promise<Blob> {
  const { widthMm, heightMm } = getPaperDimensionsMm(opts.paperSize, opts.orientation);
  const scale = opts.quality === 'ultra' ? 2.5 : opts.quality === 'high' ? 2 : 1.5;
  const imgFormat: 'JPEG' | 'PNG' = opts.quality === 'ultra' ? 'PNG' : 'JPEG';
  const jpegQuality = opts.quality === 'high' ? 0.94 : 0.86;
  const pageBg = config?.pageBackground || '#ffffff';
  const shouldDownload = config?.autoDownload ?? true;

  const pdf = new jsPDF({
    orientation: opts.orientation,
    unit: 'mm',
    format: opts.paperSize.toLowerCase() as 'a4' | 'letter' | 'a5',
    compress: true,
  });

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-16000px';
  host.style.top = '0';
  host.style.width = `${paginated.stats.pageWidthPx}px`;
  host.style.background = '#ffffff';

  const styleEl = document.createElement('style');
  styleEl.textContent = buildWordToPdfScopedCss(opts);
  host.appendChild(styleEl);

  const mTopPx = Math.round(opts.marginsCm.top * MM_PER_CM * PX_PER_MM);
  const mBottomPx = Math.round(opts.marginsCm.bottom * MM_PER_CM * PX_PER_MM);
  const mLeftPx = Math.round(opts.marginsCm.left * MM_PER_CM * PX_PER_MM);
  const mRightPx = Math.round(opts.marginsCm.right * MM_PER_CM * PX_PER_MM);
  const totalPages = paginated.pages.length;

  document.body.appendChild(host);

  try {
    for (let i = 0; i < totalPages; i++) {
      onProgress?.(i + 1, totalPages);
      const pageData = paginated.pages[i];
      const pageNum = Math.max(1, opts.pageNumberStartAt || 1) + i;
      const totalDisplay = totalPages + Math.max(1, opts.pageNumberStartAt || 1) - 1;
      const hideChrome = opts.differentFirstPage && i === 0;
      const numLabel =
        opts.pageNumberPosition !== 'none' && !hideChrome
          ? formatPageNumberLabel(pageNum, totalDisplay, opts.pageNumberFormat)
          : '';

      const sheet = document.createElement('div');
      sheet.style.position = 'relative';
      sheet.style.width = `${paginated.stats.pageWidthPx}px`;
      sheet.style.height = `${paginated.stats.pageHeightPx}px`;
      sheet.style.background = pageBg;
      sheet.style.boxSizing = 'border-box';
      sheet.style.overflow = 'hidden';
      sheet.style.fontFamily = opts.customFontCss || WORD_TO_PDF_FONTS[opts.fontId].css;

      if (opts.borderStyle !== 'none') {
        const borderEl = document.createElement('div');
        borderEl.style.position = 'absolute';
        borderEl.style.inset = '18px';
        borderEl.style.pointerEvents = 'none';
        borderEl.style.border =
          opts.borderStyle === 'double' ? '3px double #334155' : '1px solid #94a3b8';
        sheet.appendChild(borderEl);
      }

      if (opts.watermarkText.trim()) {
        const wm = document.createElement('div');
        wm.textContent = opts.watermarkText.trim().slice(0, 48);
        wm.style.position = 'absolute';
        wm.style.inset = '0';
        wm.style.display = 'flex';
        wm.style.alignItems = 'center';
        wm.style.justifyContent = 'center';
        wm.style.fontSize = '52px';
        wm.style.fontWeight = '800';
        wm.style.letterSpacing = '0.14em';
        wm.style.color = 'rgba(100, 116, 139, 0.11)';
        wm.style.transform = 'rotate(-32deg)';
        wm.style.pointerEvents = 'none';
        wm.style.whiteSpace = 'nowrap';
        sheet.appendChild(wm);
      }

      // Header band
      if (!hideChrome && (opts.headerText.trim() || opts.pageNumberPosition.startsWith('header_'))) {
        const hdr = document.createElement('div');
        hdr.style.position = 'absolute';
        hdr.style.top = `${Math.max(12, Math.round(mTopPx * 0.42))}px`;
        hdr.style.left = `${mLeftPx}px`;
        hdr.style.right = `${mRightPx}px`;
        hdr.style.display = 'flex';
        hdr.style.alignItems = 'center';
        hdr.style.justifyContent = 'space-between';
        hdr.style.fontSize = '9.5pt';
        hdr.style.color = '#64748b';
        hdr.style.paddingBottom = '4px';
        if (opts.headerText.trim()) {
          hdr.style.borderBottom = '0.75pt solid #e2e8f0';
        }
        const leftSpan = document.createElement('span');
        leftSpan.textContent =
          opts.pageNumberPosition === 'header_left' ? numLabel : opts.headerText.trim();
        const rightSpan = document.createElement('span');
        rightSpan.textContent =
          opts.pageNumberPosition === 'header_right'
            ? numLabel
            : opts.pageNumberPosition === 'header_left'
            ? opts.headerText.trim()
            : '';
        hdr.appendChild(leftSpan);
        hdr.appendChild(rightSpan);
        sheet.appendChild(hdr);
      }

      // Content area
      const body = document.createElement('div');
      body.className = 'vpdf-page-content';
      body.style.position = 'absolute';
      body.style.top = `${mTopPx}px`;
      body.style.left = `${mLeftPx}px`;
      body.style.right = `${mRightPx}px`;
      body.style.height = `${paginated.stats.contentHeightPx + 4}px`;
      body.style.overflow = 'hidden';
      body.innerHTML = pageData.html;
      sheet.appendChild(body);

      // Footer band
      if (!hideChrome && (opts.footerText.trim() || opts.pageNumberPosition.startsWith('footer_'))) {
        const ftr = document.createElement('div');
        ftr.style.position = 'absolute';
        ftr.style.bottom = `${Math.max(12, Math.round(mBottomPx * 0.36))}px`;
        ftr.style.left = `${mLeftPx}px`;
        ftr.style.right = `${mRightPx}px`;
        ftr.style.display = 'grid';
        ftr.style.gridTemplateColumns = '1fr auto 1fr';
        ftr.style.alignItems = 'center';
        ftr.style.fontSize = '9pt';
        ftr.style.color = '#64748b';
        ftr.style.paddingTop = '4px';
        if (opts.footerText.trim()) {
          ftr.style.borderTop = '0.75pt solid #e2e8f0';
        }
        const fLeft = document.createElement('span');
        fLeft.style.textAlign = 'left';
        fLeft.textContent =
          opts.pageNumberPosition === 'footer_left' ? numLabel : opts.footerText.trim();
        const fMid = document.createElement('span');
        fMid.style.textAlign = 'center';
        fMid.textContent = opts.pageNumberPosition === 'footer_center' ? numLabel : '';
        const fRight = document.createElement('span');
        fRight.style.textAlign = 'right';
        fRight.textContent =
          opts.pageNumberPosition === 'footer_right'
            ? numLabel
            : opts.pageNumberPosition === 'footer_left'
            ? opts.footerText.trim()
            : '';
        ftr.appendChild(fLeft);
        ftr.appendChild(fMid);
        ftr.appendChild(fRight);
        sheet.appendChild(ftr);
      }

      // Render floating VinaDoc objects (signatures, stamps, images, textboxes) on their matching sheet
      if (config?.floatingObjects && config.floatingObjects.length > 0) {
        const stride = config.editorSheetStridePx || paginated.stats.pageHeightPx + 36;
        config.floatingObjects.forEach((obj) => {
          const objPageIdx = Math.max(0, Math.floor(Math.max(0, obj.y) / stride));
          const targetIdx = Math.min(totalPages - 1, objPageIdx);
          if (targetIdx !== i) return;
          const localY = Math.max(0, obj.y - objPageIdx * stride);
          const el = document.createElement('div');
          el.style.position = 'absolute';
          el.style.left = `${obj.x}px`;
          el.style.top = `${Math.min(paginated.stats.pageHeightPx - 16, localY)}px`;
          el.style.width = `${obj.w}px`;
          el.style.height = `${obj.h}px`;
          el.style.zIndex = '25';
          el.style.opacity = String(obj.opacity ?? 1);
          if (obj.rotate) el.style.transform = `rotate(${obj.rotate}deg)`;
          if (obj.imageUrl) {
            const im = document.createElement('img');
            im.src = obj.imageUrl;
            im.style.width = '100%';
            im.style.height = '100%';
            im.style.objectFit = 'contain';
            el.appendChild(im);
          } else {
            el.style.display = 'flex';
            el.style.alignItems = 'center';
            el.style.justifyContent =
              obj.align === 'right' ? 'flex-end' : obj.align === 'center' ? 'center' : 'flex-start';
            el.style.background = obj.bg || 'transparent';
            el.style.color = obj.textColor || '#0f172a';
            el.style.fontSize = `${obj.fontSize || 13}px`;
            if (obj.borderWidth && obj.borderStyle !== 'none') {
              el.style.border = `${obj.borderWidth}px ${obj.borderStyle || 'solid'} ${obj.borderColor || '#334155'}`;
            }
            el.style.padding = '4px 6px';
            el.style.whiteSpace = 'pre-wrap';
            el.style.overflow = 'hidden';
            el.textContent = obj.text || '';
          }
          sheet.appendChild(el);
        });
      }

      host.appendChild(sheet);

      // Ensure images finish decoding before capture
      const imgs = Array.from(sheet.querySelectorAll('img'));
      if (imgs.length > 0) {
        await Promise.all(
          imgs.map(
            (img) =>
              img.complete
                ? Promise.resolve()
                : new Promise<void>((resolve) => {
                    img.onload = () => resolve();
                    img.onerror = () => resolve();
                    window.setTimeout(resolve, 1500);
                  })
          )
        );
      }

      const canvas = await html2canvas(sheet, {
        scale,
        useCORS: true,
        allowTaint: true,
        backgroundColor: pageBg,
        logging: false,
      });
      host.removeChild(sheet);

      if (i > 0) pdf.addPage();
      const dataUrl =
        imgFormat === 'PNG' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', jpegQuality);
      pdf.addImage(dataUrl, imgFormat, 0, 0, widthMm, heightMm, undefined, 'FAST');
    }
  } finally {
    host.remove();
  }

  const blob = pdf.output('blob');
  if (shouldDownload) {
    downloadBlob(blob, `${sanitizeFilename(title, 'VinaOffice_Word_PDF')}.pdf`);
  }
  return blob;
}

export const SAMPLE_WORD_TO_PDF_HTML = `
<h1>BÁO CÁO TỔNG KẾT HOẠT ĐỘNG QUÝ IV</h1>
<p class="vpdf-subtitle">Phòng Kế hoạch &amp; Phát triển · VinaOffice Enterprise</p>

<h2>1. Tổng quan kết quả thực hiện</h2>
<p>Trong quý IV năm nay, toàn bộ bộ phận đã hoàn thành <strong>108% kế hoạch</strong> được giao nhờ áp dụng quy trình chuẩn hóa biểu mẫu điện tử và đồng bộ hóa dữ liệu báo cáo theo thời gian thực. Tỷ lệ sai sót hồ sơ hành chính giảm mạnh so với cùng kỳ năm trước.</p>
<p>Tất cả hợp đồng, công văn và phụ lục tài chính đều được kiểm duyệt tập trung, bảo đảm đúng thể thức văn bản, canh lề chuẩn in ấn và sẵn sàng lưu trữ lâu dài ở định dạng PDF.</p>

<h2>2. Bảng chỉ tiêu chính</h2>
<table>
  <thead>
    <tr>
      <th>STT</th>
      <th>Hạng mục công việc</th>
      <th>Kế hoạch</th>
      <th>Thực hiện</th>
      <th>Tỷ lệ</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>1</td>
      <td>Chuẩn hóa bộ biểu mẫu văn phòng</td>
      <td>40 mẫu</td>
      <td>45 mẫu</td>
      <td>112,5%</td>
    </tr>
    <tr>
      <td>2</td>
      <td>Số hóa hồ sơ hợp đồng sang PDF</td>
      <td>320 bộ</td>
      <td>348 bộ</td>
      <td>108,8%</td>
    </tr>
    <tr>
      <td>3</td>
      <td>Đào tạo sử dụng quy trình mới</td>
      <td>12 buổi</td>
      <td>12 buổi</td>
      <td>100,0%</td>
    </tr>
    <tr>
      <td>4</td>
      <td>Rút ngắn thời gian phê duyệt</td>
      <td>24 giờ</td>
      <td>9 giờ</td>
      <td>Vượt mức</td>
    </tr>
  </tbody>
</table>

<h2>3. Giải pháp trọng tâm quý tới</h2>
<ul>
  <li><strong>Tự động hóa xuất bản PDF:</strong> Mọi tệp Word khi chuyển sang PDF đều được tự động ngắt trang sạch đẹp, không cắt ngang dòng chữ hoặc hàng bảng.</li>
  <li><strong>Đồng bộ hóa thương hiệu:</strong> Chuẩn hóa phông chữ tiếng Việt, đầu trang, chân trang và đánh số trang thống nhất toàn công ty.</li>
  <li><strong>Tối ưu dung lượng lưu trữ:</strong> Cân bằng giữa độ sắc nét in ấn và kích thước tệp gọn nhẹ để gửi qua email nhanh chóng.</li>
</ul>

<blockquote>"Một văn bản được trình bày chuẩn mực, phân trang hợp lý không chỉ giúp người đọc nắm bắt thông tin nhanh hơn mà còn thể hiện sự chuyên nghiệp của tổ chức."</blockquote>

<h2>4. Kết luận &amp; Kiến nghị</h2>
<p>Đề nghị Ban Giám đốc phê duyệt triển khai áp dụng bộ chuẩn định dạng PDF cho toàn bộ tài liệu đối ngoại, báo cáo tài chính và hồ sơ thầu kể từ đầu quý tiếp theo. Bộ phận Kỹ thuật sẽ chịu trách nhiệm hỗ trợ hướng dẫn trong tuần đầu triển khai.</p>
`;
