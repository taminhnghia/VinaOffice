import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import type { CellStyle, ExcelPayload, ExcelSheet, WordCustomMargins, WordPayload } from '../types';
import { colIndexToLetter, evaluateCell } from './formulaEngine';

export function resolveWordMarginsCm(payload: Pick<WordPayload, 'margins' | 'customMargins'>): WordCustomMargins {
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
 * Reliable file download helper that works cleanly inside sandboxed iframes and all browsers.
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
    #vinaoffice-print-mount table { border-collapse: collapse; width: 100%; margin: 10px 0; }
    #vinaoffice-print-mount th, #vinaoffice-print-mount td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
    #vinaoffice-print-mount th { background: #f1f5f9; font-weight: 600; }
    #vinaoffice-print-mount img { max-width: 100%; height: auto; }
    #vinaoffice-print-mount .word-page-break { page-break-after: always; break-after: page; height: 1px; border: none; }
    #vinaoffice-print-mount .word-callout { padding: 12px 14px; border: 1px solid #bfdbfe; background: #eff6ff; border-radius: 6px; margin: 12px 0; }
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

/**
 * Legacy-compatible wrapper around printDocumentReliable.
 */
export function printHtmlSafely(title: string, bodyHtml: string, extraCss = ''): boolean {
  const status = printDocumentReliable({ title, bodyHtml, extraCss });
  return status === 'printed';
}

/**
 * Generates a crisp multi-page PDF Blob from any rendered DOM element (for direct download OR embedded print viewer).
 */
export async function buildPdfBlobFromElement(
  element: HTMLElement,
  orientation: 'portrait' | 'landscape' = 'portrait',
  pageSize: 'A4' | 'Letter' | 'A5' = 'A4'
): Promise<Blob> {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    allowTaint: true,
    backgroundColor: '#ffffff',
    logging: false,
    ignoreElements: (el) => {
      if (el === element || el.contains(element)) return false;
      return el.classList?.contains('no-print') || el.getAttribute('data-no-export') === 'true';
    },
    onclone: (_doc, clonedEl) => {
      let parent = clonedEl.parentElement;
      while (parent && parent !== _doc.body) {
        if (parent.style.transform && parent.style.transform !== 'none') {
          parent.style.transform = 'none';
        }
        parent = parent.parentElement;
      }
    },
  });

  const imgData = canvas.toDataURL('image/jpeg', 0.95);
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: pageSize.toLowerCase() as 'a4' | 'letter' | 'a5',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const imgW = pageW;
  const imgH = (canvas.height * imgW) / canvas.width;

  let heightLeft = imgH;
  let position = 0;

  pdf.addImage(imgData, 'JPEG', 0, position, imgW, imgH, undefined, 'FAST');
  heightLeft -= pageH;

  while (heightLeft > 2) {
    position = heightLeft - imgH;
    pdf.addPage();
    pdf.addImage(imgData, 'JPEG', 0, position, imgW, imgH, undefined, 'FAST');
    heightLeft -= pageH;
  }

  return pdf.output('blob');
}

/**
 * Exports a rendered DOM page element directly to a crisp multi-page PDF file.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  filename: string,
  orientation: 'portrait' | 'landscape' = 'portrait',
  pageSize: 'A4' | 'Letter' | 'A5' = 'A4'
): Promise<void> {
  const pdfBlob = await buildPdfBlobFromElement(element, orientation, pageSize);
  downloadBlob(pdfBlob, `${sanitizeFilename(filename)}.pdf`);
}

function dataUrlToUint8Array(dataUrl: string): { bytes: Uint8Array; type: 'png' | 'jpg' } | null {
  try {
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) return null;
    const rawType = match[1].toLowerCase();
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return { bytes, type: rawType === 'png' ? 'png' : 'jpg' };
  } catch {
    return null;
  }
}

function extractInlineRuns(node: Node, inherited: { bold?: boolean; italics?: boolean; underline?: boolean; color?: string } = {}): TextRun[] {
  const runs: TextRun[] = [];
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent || '';
    if (text) {
      runs.push(
        new TextRun({
          text,
          bold: inherited.bold,
          italics: inherited.italics,
          underline: inherited.underline ? {} : undefined,
          color: inherited.color,
        })
      );
    }
    return runs;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return runs;
  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();
  if (tag === 'BR') {
    runs.push(new TextRun({ break: 1 }));
    return runs;
  }
  const nextStyle = {
    bold: inherited.bold || tag === 'STRONG' || tag === 'B',
    italics: inherited.italics || tag === 'EM' || tag === 'I',
    underline: inherited.underline || tag === 'U',
    color: inherited.color,
  };
  for (const child of Array.from(el.childNodes)) {
    runs.push(...extractInlineRuns(child, nextStyle));
  }
  return runs;
}

function parseAlign(el: HTMLElement) {
  const textAlign = (el.style?.textAlign || el.getAttribute('align') || '').toLowerCase();
  if (textAlign === 'center') return AlignmentType.CENTER;
  if (textAlign === 'right') return AlignmentType.RIGHT;
  if (textAlign === 'justify') return AlignmentType.JUSTIFIED;
  return AlignmentType.LEFT;
}

/**
 * Generates an authentic Microsoft Word .docx binary file preserving headings,
 * formatting, tables, lists, floating textboxes, signatures, and embedded images.
 */
export async function buildWordDocxBlob(title: string, payload: WordPayload): Promise<Blob> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(payload.html || '<p></p>', 'text/html');
  const children: (Paragraph | Table)[] = [];

  const processBlock = (el: HTMLElement) => {
    const tag = el.tagName.toUpperCase();

    if (el.classList.contains('word-page-break')) {
      children.push(new Paragraph({ pageBreakBefore: true, children: [] }));
      return;
    }

    if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
      const heading =
        tag === 'H1' ? HeadingLevel.HEADING_1 : tag === 'H2' ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;
      children.push(
        new Paragraph({
          heading,
          alignment: parseAlign(el),
          children: extractInlineRuns(el, { bold: true }),
          spacing: { before: 200, after: 120 },
        })
      );
      return;
    }

    if (tag === 'UL' || tag === 'OL') {
      const items = Array.from(el.querySelectorAll(':scope > li'));
      items.forEach((li, idx) => {
        children.push(
          new Paragraph({
            bullet: tag === 'UL' ? { level: 0 } : undefined,
            children:
              tag === 'OL'
                ? [new TextRun({ text: `${idx + 1}. `, bold: true }), ...extractInlineRuns(li)]
                : extractInlineRuns(li),
            spacing: { after: 80 },
          })
        );
      });
      return;
    }

    if (tag === 'TABLE') {
      const trNodes = Array.from(el.querySelectorAll('tr'));
      if (trNodes.length === 0) return;
      const rows = trNodes.map((tr) => {
        const cells = Array.from(tr.querySelectorAll('th, td'));
        const isBorderless = cells.every((c) => (c as HTMLElement).style.border === 'none');
        return new TableRow({
          children: cells.map(
            (cell) =>
              new TableCell({
                borders: isBorderless
                  ? {
                      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    }
                  : undefined,
                children: [
                  new Paragraph({
                    alignment: parseAlign(cell as HTMLElement),
                    children: extractInlineRuns(cell, { bold: cell.tagName === 'TH' }),
                  }),
                ],
              })
          ),
        });
      });
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows,
        })
      );
      return;
    }

    const img = tag === 'IMG' ? (el as HTMLImageElement) : el.querySelector('img');
    if (img && img.src.startsWith('data:image/')) {
      const decoded = dataUrlToUint8Array(img.src);
      if (decoded) {
        const targetW = Math.min(520, Math.max(120, parseInt(img.style.width || '360', 10) || 360));
        const targetH = Math.round(targetW * 0.65);
        children.push(
          new Paragraph({
            alignment: parseAlign(el),
            children: [
              new ImageRun({
                data: decoded.bytes,
                type: decoded.type,
                transformation: { width: targetW, height: targetH },
              }),
            ],
            spacing: { before: 120, after: 120 },
          })
        );
        return;
      }
    }

    const runs = extractInlineRuns(el);
    if (runs.length > 0) {
      children.push(
        new Paragraph({
          alignment: parseAlign(el),
          children: runs,
          spacing: { after: 120 },
        })
      );
    }
  };

  for (const node of Array.from(parsed.body.childNodes)) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      processBlock(node as HTMLElement);
    } else if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
      children.push(new Paragraph({ children: [new TextRun(node.textContent.trim())] }));
    }
  }

  // Append floating objects (Textboxes, Images, Signatures, Stamps) cleanly
  if (payload.objects && payload.objects.length > 0) {
    for (const obj of payload.objects) {
      if ((obj.kind === 'textbox' || obj.kind === 'shape') && obj.text) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    children: [
                      new Paragraph({
                        children: [new TextRun({ text: obj.text })],
                        spacing: { before: 80, after: 80 },
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
        );
      } else if (obj.imageUrl && obj.imageUrl.startsWith('data:image/')) {
        const decoded = dataUrlToUint8Array(obj.imageUrl);
        if (decoded) {
          children.push(
            new Paragraph({
              alignment: obj.kind === 'signature' || obj.kind === 'stamp' ? AlignmentType.RIGHT : AlignmentType.CENTER,
              children: [
                new ImageRun({
                  data: decoded.bytes,
                  type: decoded.type,
                  transformation: {
                    width: Math.min(480, Math.max(80, Math.round(obj.w))),
                    height: Math.min(360, Math.max(60, Math.round(obj.h))),
                  },
                }),
              ],
              spacing: { before: 120, after: 120 },
            })
          );
        }
      }
    }
  }

  const marginsCm = resolveWordMarginsCm(payload);
  const cmToTwips = (cm: number) => Math.round(cm * 567);

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: cmToTwips(marginsCm.top),
              right: cmToTwips(marginsCm.right),
              bottom: cmToTwips(marginsCm.bottom),
              left: cmToTwips(marginsCm.left),
            },
          },
        },
        children: children.length > 0 ? children : [new Paragraph('')],
      },
    ],
  });

  return await Packer.toBlob(doc);
}

export async function exportWordToDocx(title: string, payload: WordPayload): Promise<void> {
  const blob = await buildWordDocxBlob(title, payload);
  downloadBlob(blob, `${sanitizeFilename(title, 'VinaOffice_Word')}.docx`);
}

/**
 * Exports a batch of Mail Merge records as separate .docx files packed into a single .zip archive.
 */
export async function exportMailMergeToZip(
  baseTitle: string,
  basePayload: WordPayload,
  items: { fileName: string; html: string }[]
): Promise<void> {
  const zip = new JSZip();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const safeName = sanitizeFilename(item.fileName || `Ban_${i + 1}`, `Ban_${i + 1}`);
    const blob = await buildWordDocxBlob(safeName, { ...basePayload, html: item.html });
    zip.file(`${String(i + 1).padStart(2, '0')}_${safeName}.docx`, blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(zipBlob, `${sanitizeFilename(baseTitle, 'MailMerge')}_Batch_${items.length}_files.zip`);
}

/**
 * Imports a native Microsoft Word .docx file directly into clean HTML via mammoth.
 */
export async function importDocxToHtml(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer });
  return result.value || '<p></p>';
}

/**
 * Exports all sheets of an ExcelPayload into a real multi-sheet .xlsx workbook
 * preserving formulas (=SUM, =IF, =VLOOKUP...), column widths, and merged cells.
 */
export function exportExcelToXlsx(title: string, payload: ExcelPayload): void {
  const wb = XLSX.utils.book_new();

  for (const sheet of payload.sheets) {
    const ws: XLSX.WorkSheet = {};
    let maxR = 0;
    let maxC = 0;

    for (const [key, rawVal] of Object.entries(sheet.cells)) {
      const m = key.match(/^([A-Z]+)(\d+)$/);
      if (!m) continue;
      const colIdx = XLSX.utils.decode_col(m[1]);
      const rowIdx = parseInt(m[2], 10) - 1;
      maxR = Math.max(maxR, rowIdx);
      maxC = Math.max(maxC, colIdx);

      const evaluated = evaluateCell(key, sheet.cells);
      if (rawVal.startsWith('=')) {
        ws[key] = {
          t: typeof evaluated === 'number' ? 'n' : 's',
          f: rawVal.slice(1),
          v: evaluated,
        };
      } else if (rawVal !== '' && !Number.isNaN(Number(rawVal))) {
        ws[key] = { t: 'n', v: Number(rawVal) };
      } else {
        ws[key] = { t: 's', v: rawVal };
      }
    }

    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(1, maxR), c: Math.max(1, maxC) } });

    if (sheet.colWidths) {
      const cols: XLSX.ColInfo[] = [];
      for (let c = 0; c <= Math.max(13, maxC); c++) {
        const letter = colIndexToLetter(c);
        const px = sheet.colWidths[letter];
        cols.push(px ? { wpx: px } : { wch: 16 });
      }
      ws['!cols'] = cols;
    }

    if (sheet.merges && sheet.merges.length > 0) {
      ws['!merges'] = sheet.merges.map((mg) => XLSX.utils.decode_range(`${mg.start}:${mg.end}`));
    }

    const safeSheetName = (sheet.name || 'Sheet').replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Sheet';
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  }

  const arrayBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  downloadBlob(blob, `${sanitizeFilename(title, 'VinaOffice_Excel')}.xlsx`);
}

/**
 * Imports a real .xlsx / .xls / .csv file into VinaOffice ExcelSheet[] preserving formulas & merges.
 */
export async function importXlsxFile(file: File): Promise<ExcelSheet[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellFormula: true });
  const sheets: ExcelSheet[] = [];

  wb.SheetNames.forEach((name, idx) => {
    const ws = wb.Sheets[name];
    if (!ws) return;
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};
    const ref = ws['!ref'];
    if (ref) {
      const range = XLSX.utils.decode_range(ref);
      const maxR = Math.min(range.e.r, 79);
      const maxC = Math.min(range.e.c, 13);
      for (let r = range.s.r; r <= maxR; r++) {
        for (let c = range.s.c; c <= maxC; c++) {
          const addr = XLSX.utils.encode_cell({ r, c });
          const cell = ws[addr];
          if (!cell) continue;
          if (cell.f) {
            cells[addr] = `=${cell.f}`;
          } else if (cell.v !== undefined && cell.v !== null) {
            cells[addr] = String(cell.v);
          }
          if (r === 0) {
            styles[addr] = { bold: true, bg: '#f1f5f9' };
          } else if (typeof cell.v === 'number') {
            styles[addr] = { align: 'right', format: Math.abs(cell.v) >= 10000 ? 'vnd' : 'number' };
          }
        }
      }
    }

    const merges = (ws['!merges'] || []).map((m) => ({
      start: XLSX.utils.encode_cell(m.s),
      end: XLSX.utils.encode_cell(m.e),
    }));

    sheets.push({
      id: `sheet_imp_${Date.now()}_${idx}`,
      name: name.slice(0, 28),
      cells,
      styles,
      merges: merges.length ? merges : undefined,
      freezeRow1: true,
    });
  });

  return sheets;
}
