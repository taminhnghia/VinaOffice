import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from 'docx';
import mammoth from 'mammoth';
import {
  buildXlsxBufferFromPayload,
  parseSpreadsheetBufferSafe,
} from '../src/utils/safeXlsxAdapter';
import JSZip from 'jszip';

import {
  VN_PIT_POLICY_VERSIONS,
  calculateVnPitTax,
  calculateVnPitTaxForDate,
  evaluateCell,
  getVnPitPolicyForDate,
  isErrorValue,
  type VnTaxPolicyVersion,
} from '../src/utils/formulaEngine.ts';

describe('VinaSheet FORM-01 — Strict Error Propagation', () => {
  it('propagates #CYCLE!, #DIV/0!, #REF!, and #VALUE! through arithmetic and unary operators', () => {
    const cells: Record<string, string> = {
      A1: '=A2',
      A2: '=A1',
      B1: '=1/0',
      C1: '=A1+10',
      C2: '=10+A1',
      C3: '=10/A1',
      C4: '=A1*5',
      C5: '=A1^2',
      C6: '=-A1',
      C7: '=B1+100',
      C8: '=B1*2',
      C9: '=MissingSheet!A1+5',
      C10: '=10+"abc"',
      C11: '="abc"-1',
    };

    assert.equal(evaluateCell('A1', cells), '#CYCLE!');
    assert.equal(evaluateCell('B1', cells), '#DIV/0!');
    assert.equal(evaluateCell('C1', cells), '#CYCLE!');
    assert.equal(evaluateCell('C2', cells), '#CYCLE!');
    assert.equal(evaluateCell('C3', cells), '#CYCLE!');
    assert.equal(evaluateCell('C4', cells), '#CYCLE!');
    assert.equal(evaluateCell('C5', cells), '#CYCLE!');
    assert.equal(evaluateCell('C6', cells), '#CYCLE!');
    assert.equal(evaluateCell('C7', cells), '#DIV/0!');
    assert.equal(evaluateCell('C8', cells), '#DIV/0!');
    assert.equal(evaluateCell('C9', cells), '#REF!');
    assert.equal(evaluateCell('C10', cells), '#VALUE!');
    assert.equal(evaluateCell('C11', cells), '#VALUE!');
  });

  it('propagates errors through aggregate, nested, and conditional formulas while preserving IFERROR/IFNA/ISERROR/ISERR', () => {
    const cells: Record<string, string> = {
      A1: '10',
      A2: '=1/0',
      A3: '30',
      B1: '=SUM(A1:A3)',
      B2: '=AVERAGE(A1:A3)',
      B3: '=MAX(A1:A3)',
      B4: '=ROUND(A2,2)',
      B5: '=IF(A2>0,"OK","BAD")',
      B6: '=IF(1>0,A2,"FALLBACK")',
      B7: '=IFS(A2>0,"X",TRUE,"Y")',
      B8: '=A2>5',
      B9: '=IFERROR(A2,999)',
      B10: '=ISERROR(A2)',
      B11: '=ISERR(A2)',
      B12: '=ISNA(A2)',
      B13: '=IFNA(VLOOKUP("NOPE",A1:A1,1,0),"MISSING")',
      B14: '=ISERR(VLOOKUP("NOPE",A1:A1,1,0))',
      B15: '=IFERROR(SUM(A1:A3)+100,0)',
      B16: '=SUM(A1,A3)',
    };

    assert.equal(evaluateCell('B1', cells), '#DIV/0!');
    assert.equal(evaluateCell('B2', cells), '#DIV/0!');
    assert.equal(evaluateCell('B3', cells), '#DIV/0!');
    assert.equal(evaluateCell('B4', cells), '#DIV/0!');
    assert.equal(evaluateCell('B5', cells), '#DIV/0!');
    assert.equal(evaluateCell('B6', cells), '#DIV/0!');
    assert.equal(evaluateCell('B7', cells), '#DIV/0!');
    assert.equal(evaluateCell('B8', cells), '#DIV/0!');
    assert.equal(evaluateCell('B9', cells), 999);
    assert.equal(evaluateCell('B10', cells), true);
    assert.equal(evaluateCell('B11', cells), true);
    assert.equal(evaluateCell('B12', cells), false);
    assert.equal(evaluateCell('B13', cells), 'MISSING');
    assert.equal(evaluateCell('B14', cells), false);
    assert.equal(evaluateCell('B15', cells), 0);
    assert.equal(evaluateCell('B16', cells), 40);
    assert.equal(isErrorValue('#CYCLE!'), true);
    assert.equal(isErrorValue('#FF5733'), false);
    assert.equal(isErrorValue('#1 Heading'), false);
  });

  it('evaluates cross-sheet references and propagates cross-sheet #REF! and #CYCLE!', () => {
    const sheets: Record<string, Record<string, string>> = {
      Sheet1: {
        A1: '=Sheet2!A1+50',
        A2: '=Sheet2!B1*2',
        A3: '=Sheet99!A1',
        A4: '=Sheet2!C1',
      },
      Sheet2: {
        A1: '100',
        B1: '=1/0',
        C1: '=Sheet1!A4',
      },
    };

    assert.equal(evaluateCell('A1', sheets.Sheet1, new Set(), undefined, sheets, 'Sheet1'), 150);
    assert.equal(evaluateCell('A2', sheets.Sheet1, new Set(), undefined, sheets, 'Sheet1'), '#DIV/0!');
    assert.equal(evaluateCell('A3', sheets.Sheet1, new Set(), undefined, sheets, 'Sheet1'), '#REF!');
    assert.equal(evaluateCell('A4', sheets.Sheet1, new Set(), undefined, sheets, 'Sheet1'), '#CYCLE!');
  });
});

describe('Financial Formulas — Version & Effective Date', () => {
  it('selects the right VN PIT policy version by effective date', () => {
    assert.equal(VN_PIT_POLICY_VERSIONS.length >= 2, true);
    assert.equal(getVnPitPolicyForDate('2019-12-31')?.version, 'vn-pit-2013.07');
    assert.equal(getVnPitPolicyForDate('2019-12-31')?.selfDeductionVnd, 9_000_000);
    assert.equal(getVnPitPolicyForDate('2020-06-30')?.version, 'vn-pit-2013.07');
    assert.equal(getVnPitPolicyForDate('2020-07-01')?.version, 'vn-pit-2020.07');
    assert.equal(getVnPitPolicyForDate('2020-07-01')?.selfDeductionVnd, 11_000_000);
    assert.equal(getVnPitPolicyForDate('2026-12-21')?.version, 'vn-pit-2020.07');
    assert.equal(getVnPitPolicyForDate('2000-01-01'), null);
    assert.equal(getVnPitPolicyForDate('invalid-date'), null);
  });

  it('computes PIT tax consistently with effective date and custom schedule overrides', () => {
    const base = calculateVnPitTax(18_000_000);
    const byDate = calculateVnPitTaxForDate(18_000_000, '2026-01-01');
    assert.ok(byDate);
    assert.equal(byDate.tax, base);
    assert.equal(byDate.tax, 1_950_000);
    assert.equal(byDate.policyVersion, 'vn-pit-2020.07');

    const customSchedule: VnTaxPolicyVersion[] = [
      ...VN_PIT_POLICY_VERSIONS,
      {
        version: 'custom-test-2027.01',
        effectiveFrom: '2027-01-01',
        reference: 'Custom test schedule',
        selfDeductionVnd: 15_000_000,
        dependentDeductionVnd: 6_000_000,
        brackets: [
          [10_000_000, 0.05],
          [Infinity, 0.1],
        ],
      },
    ];
    const future = calculateVnPitTaxForDate(18_000_000, '2027-02-01', customSchedule);
    assert.ok(future);
    assert.equal(future.policyVersion, 'custom-test-2027.01');
    assert.equal(future.tax, 1_300_000); // 10M * 5% + 8M * 10%
  });
});

describe('Office Import/Export Roundtrip (DOCX, XLSX, PPTX)', () => {
  it('round-trips a Vietnamese DOCX document with heading, bold text, and table', async () => {
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({
              heading: HeadingLevel.HEADING_1,
              children: [new TextRun('BÁO CÁO QUÝ IV — VINAOFFICE AI')],
            }),
            new Paragraph({
              children: [new TextRun({ text: 'Nội dung kiểm thử tiếng Việt có dấu: Đặng Thị Ngọc', bold: true })],
            }),
            new Table({
              rows: [
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph('Chỉ tiêu')] }),
                    new TableCell({ children: [new Paragraph('Giá trị')] }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph('Doanh thu')] }),
                    new TableCell({ children: [new Paragraph('1.500.000.000 ₫')] }),
                  ],
                }),
              ],
            }),
          ],
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const result = await mammoth.convertToHtml({ buffer });
    assert.ok(result.value.includes('BÁO CÁO QUÝ IV'));
    assert.ok(result.value.includes('Đặng Thị Ngọc'));
    assert.ok(result.value.includes('Doanh thu'));
    assert.ok(result.value.includes('1.500.000.000 ₫'));
  });

  it('round-trips a multi-sheet XLSX workbook via ExcelJS preserving formulas, VND format, styles, notes, merges, Unicode & rejecting legacy .xls', async () => {
    const outBuf = await buildXlsxBufferFromPayload({
      activeSheetId: 's1',
      sheets: [
        {
          id: 's1',
          name: 'TổngHợp',
          cells: {
            A1: 'Báo cáo Quý IV — VinaOffice',
            A2: '1000000',
            A3: '2500000',
            A4: '=SUM(A2:A3)',
            B2: '2026-12-23',
          },
          styles: {
            A1: { bold: true, bg: '#eff6ff', color: '#1d4ed8' },
            A4: { bold: true, format: 'vnd', align: 'right' },
          },
          notes: {
            A4: 'Tổng doanh thu thực thu',
          },
          colWidths: { A: 210 },
          rowHeights: { 1: 30 },
          merges: [{ start: 'A1', end: 'B1' }],
        },
        {
          id: 's2',
          name: 'ThamChiếu',
          cells: {
            A1: 'Nhân đôi',
            A2: '=TổngHợp!A4*2',
          },
          styles: {},
        },
      ],
    });

    const parsed = await parseSpreadsheetBufferSafe('baocao.xlsx', outBuf);
    assert.deepEqual(parsed.sheets.map((s) => s.name), ['TổngHợp', 'ThamChiếu']);
    assert.equal(parsed.sheets[0].cells.A1, 'Báo cáo Quý IV — VinaOffice');
    assert.equal(parsed.sheets[0].cells.A4, '=SUM(A2:A3)');
    assert.equal(parsed.sheets[0].cells.B2, '2026-12-23');
    assert.equal(parsed.sheets[0].styles.A1?.bold, true);
    assert.equal(parsed.sheets[0].styles.A4?.format, 'vnd');
    assert.equal(parsed.sheets[0].notes?.A4, 'Tổng doanh thu thực thu');
    assert.equal(parsed.sheets[0].merges?.length, 1);
    assert.equal(parsed.sheets[1].cells.A2, '=TổngHợp!A4*2');

    const fakeOle2 = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).buffer;
    await assert.rejects(() => parseSpreadsheetBufferSafe('legacy.xls', fakeOle2), /\.xls/i);
  });

  it('round-trips a minimal PPTX zip archive preserving slide XML order and Vietnamese text', async () => {
    const zip = new JSZip();
    const slideXml = (title: string, body: string) =>
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
       <p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
              xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
         <p:cSld><p:spTree>
           <p:sp><p:txBody><a:p><a:r><a:t>${title}</a:t></a:r></a:p><a:p><a:r><a:t>${body}</a:t></a:r></a:p></p:txBody></p:sp>
         </p:spTree></p:cSld>
       </p:sld>`;

    zip.file('ppt/slides/slide1.xml', slideXml('Trang bìa VinaSlide', 'Chuyển đổi số doanh nghiệp'));
    zip.file('ppt/slides/slide2.xml', slideXml('Kế hoạch 2027', 'Mở rộng hệ sinh thái'));

    const buf = await zip.generateAsync({ type: 'nodebuffer' });
    const reopened = await JSZip.loadAsync(buf);
    const slideFiles = Object.keys(reopened.files)
      .filter((n) => /^ppt\/slides\/slide\d+\.xml$/i.test(n))
      .sort();

    assert.deepEqual(slideFiles, ['ppt/slides/slide1.xml', 'ppt/slides/slide2.xml']);
    const s1 = await reopened.files['ppt/slides/slide1.xml'].async('string');
    const s2 = await reopened.files['ppt/slides/slide2.xml'].async('string');
    assert.ok(s1.includes('Trang bìa VinaSlide'));
    assert.ok(s1.includes('Chuyển đổi số doanh nghiệp'));
    assert.ok(s2.includes('Kế hoạch 2027'));
  });
});
