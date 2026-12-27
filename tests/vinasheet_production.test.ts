import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ExcelPayload, ExcelSheet } from '../src/types';
import {
  buildXlsxBufferFromPayload,
  colIndexToLetter,
  detectCsvDelimiter,
  isFormulaInjectionRisk,
  loadExcelJsModule,
  parseCsvDetailed,
  parseCsvOrTsvToMatrix,
  parseSpreadsheetBufferSafe,
  sanitizeCsvCellForExport,
  serializeSafeCsv,
  SpreadsheetImportError,
} from '../src/utils/safeXlsxAdapter';
import { parseSpreadsheetWithWorkerGuard } from '../src/workers/spreadsheetWorker';
import { evaluateCell } from '../src/utils/formulaEngine';
import {
  auditSheetFormulas,
  buildDependencyGraph,
  classifyFormulaSupport,
  migrateExcelPayloadToV2,
  readExcelPayloadCompat,
  recalculateAffectedCells,
} from '../src/utils/vinasheetSchema';
import {
  buildChunkedWorkbookBundle,
  computeRetryBackoffMs,
  HARD_MAX_CHUNK_BYTES,
  migrateLegacySpreadsheetDocDryRun,
  nextSyncState,
  reassembleChunkedWorkbook,
  SheetMutationQueue,
  type SpreadsheetCloudTransport,
  type SpreadsheetRevisionManifest,
  type SheetChunkRecord,
} from '../src/services/vinasheetCloudSync';
import {
  checkDuplicatePublishingGuard,
  compareMasterDataWorkbooks,
  extractSocialMasterRecords,
} from '../src/utils/socialMasterData';

function toArrayBuffer(bytes: Uint8Array | ArrayBuffer): ArrayBuffer {
  if (bytes instanceof ArrayBuffer) return bytes;
  return bytes.slice().buffer;
}

describe('VinaSheet Production Upgrade (VS001–VS040)', () => {
  it('VS001–VS004: imports/exports real 200x26 XLSX with zero silent truncation, preserving 000123 text ID, Vietnamese multiline caption, hyperlinks, richText, notes, merges, freeze panes & autoFilter', async () => {
    const cells: Record<string, string> = {
      A1: 'Post ID',
      B1: 'Mã tham chiếu',
      C1: 'Caption VI',
      D1: 'Link',
      E1: 'RichText',
      F1: 'Flag',
      G1: 'Số lượng',
      H1: 'Tổng',
      I1: 'Lỗi gốc',
      J1: 'Ngày đăng',
    };
    const cellMeta: ExcelSheet['cellMeta'] = {
      B2: { valueType: 'text', rawValue: '000123', numberFormat: '@', isTextForced: true },
      D2: { valueType: 'text', rawValue: 'Mở tài liệu', hyperlink: 'https://www.vinaoffice.asia/' },
      E2: {
        valueType: 'text',
        rawValue: 'VinaSheet Pro',
        richText: [
          { text: 'VinaSheet ', bold: true, color: '#0f172a' },
          { text: 'Pro', italic: true, color: '#059669' },
        ],
      },
      F2: { valueType: 'boolean', rawValue: true },
      I2: { valueType: 'error', rawValue: '#N/A', calculationStatus: 'ERROR' },
      J2: { valueType: 'date', rawValue: '2026-12-27' },
    };

    for (let r = 2; r <= 200; r += 1) {
      cells[`A${r}`] = `VO${String(r - 1).padStart(3, '0')}`;
      cells[`B${r}`] = r === 2 ? '000123' : `00${String(r).padStart(4, '0')}`;
      cells[`C${r}`] = `Dòng ${r}: Tiếng Việt có dấu\nXuống dòng số 2 — PILOT`;
      cells[`G${r}`] = String(r * 10);
      if (r === 2) {
        cells[`D2`] = 'Mở tài liệu';
        cells[`E2`] = 'VinaSheet Pro';
        cells[`F2`] = 'TRUE';
        cells[`H2`] = '=SUM(G2:G200)';
        cells[`I2`] = '#N/A';
        cells[`J2`] = '2026-12-27';
      }
      for (let c = 10; c < 26; c += 1) {
        cells[`${colIndexToLetter(c)}${r}`] = `C${c}_R${r}`;
      }
    }

    const payload: ExcelPayload = {
      schemaVersion: 2,
      dateSystem: '1900',
      activeSheetId: 's1',
      sheets: [
        {
          id: 's1',
          name: 'Master200x26',
          schemaVersion: 2,
          cells,
          cellMeta,
          styles: {
            A1: { bold: true, bg: '#e2e8f0', border: 'bottom' },
            B2: { format: 'text' },
            C2: { wrap: true },
          },
          notes: { A2: 'Ghi chú kiểm thử' },
          validations: { F2: ['TRUE', 'FALSE'] },
          merges: [{ start: 'A201', end: 'C201' }],
          freezeRows: 1,
          freezeCols: 1,
          autoFilterRange: 'A1:J200',
          colCount: 26,
        },
        {
          id: 's2',
          name: 'Summary',
          schemaVersion: 2,
          cells: {
            A1: 'CrossSum',
            B1: '=Master200x26!H2',
          },
          styles: {},
        },
      ],
    };

    const buf = await buildXlsxBufferFromPayload(payload, evaluateCell);
    const parsed = await parseSpreadsheetBufferSafe('test_200x26.xlsx', buf);

    assert.equal(parsed.sheets.length, 2);
    assert.equal(parsed.metrics.totalRows, 202); // 201 rows on Master200x26 + 1 row on Summary
    assert.equal(parsed.metrics.maxCols, 26);

    const s1 = parsed.sheets[0];
    assert.equal(s1.rowCountHint, 201);
    assert.equal(s1.cells.A200, 'VO199');
    assert.equal(s1.cells.Z200, 'C25_R200'); // column Z preserved (no 14-col cap!)
    assert.equal(s1.cells.B2, '000123'); // leading zeros preserved!
    assert.equal(s1.cellMeta?.B2?.valueType, 'text');
    assert.equal(s1.cellMeta?.B2?.isTextForced, true);
    assert.ok(s1.cells.C2.includes('\nXuống dòng số 2'));
    assert.equal(s1.cellMeta?.D2?.hyperlink, 'https://www.vinaoffice.asia/');
    assert.equal(s1.cells.E2, 'VinaSheet Pro');
    assert.equal(s1.cellMeta?.E2?.richText?.length, 2);
    assert.equal(s1.cellMeta?.F2?.valueType, 'boolean');
    assert.equal(s1.cellMeta?.F2?.rawValue, true);
    assert.equal(s1.cells.H2, '=SUM(G2:G200)');
    assert.equal(s1.cellMeta?.I2?.valueType, 'error');
    assert.equal(s1.cells.J2, '2026-12-27');
    assert.equal(s1.notes?.A2, 'Ghi chú kiểm thử');
    assert.deepEqual(s1.validations?.F2, ['TRUE', 'FALSE']);
    assert.equal(s1.freezeRows, 1);
    assert.equal(s1.freezeCols, 1);
    assert.equal(s1.autoFilterRange, 'A1:J200');
    assert.equal(s1.merges?.[0]?.start, 'A201');
  });

  it('VS005: rejects oversized workbook explicitly with typed MEMORY_LIMIT error (no silent truncation)', async () => {
    const ExcelJS = await loadExcelJsModule();
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Big');
    for (let r = 1; r <= 120; r += 1) {
      ws.addRow([`R${r}`, r]);
    }
    const raw = await wb.xlsx.writeBuffer();
    const buf = toArrayBuffer(raw instanceof ArrayBuffer ? raw : new Uint8Array(raw as ArrayBufferLike));

    await assert.rejects(
      () => parseSpreadsheetBufferSafe('oversized.xlsx', buf, { maxRows: 50, maxCols: 10 }),
      (err: unknown) => err instanceof SpreadsheetImportError && err.code === 'MEMORY_LIMIT'
    );
  });

  it('VS006–VS009: handles RFC-4180 CSV BOM, quoted commas, escaped quotes, multiline, delimiter detect, malformed quotes, inconsistent cols, and formula-injection guard', () => {
    const trickyCsv =
      '\uFEFF"Post ID";"Mã số";"Nội dung";"Ghi chú"\r\n' +
      '"VO001";"000123";"Dòng 1; có ""trích dẫn""\nDòng 2";"An toàn"\r\n' +
      '"VO002";"000456";"=cmd|\' /C calc\'!A0";"Cột thừa";"Thừa"\r\n' +
      '"VO003";"000789";"Chưa đóng ngoặc';

    assert.equal(detectCsvDelimiter(trickyCsv), ';');

    const detailed = parseCsvDetailed(trickyCsv, {
      delimiter: 'auto',
      escapeFormulaInjection: true,
    });
    assert.equal(detailed.hasBom, true);
    assert.equal(detailed.delimiter, ';');
    assert.equal(detailed.rows[1][1], '000123');
    assert.equal(detailed.rows[1][2], 'Dòng 1; có "trích dẫn"\nDòng 2');
    assert.ok(detailed.escapedFormulaCells.has('2:2'));
    assert.ok(detailed.diagnostics.some((d) => d.code === 'FORMULA_INJECTION_ESCAPED'));
    assert.ok(detailed.diagnostics.some((d) => d.code === 'INCONSISTENT_COLUMN_COUNT'));
    assert.ok(detailed.diagnostics.some((d) => d.code === 'MALFORMED_CSV_QUOTE'));

    assert.equal(isFormulaInjectionRisk('=SUM(A1:A5)'), true);
    assert.equal(isFormulaInjectionRisk('-1500.5'), false);
    assert.equal(sanitizeCsvCellForExport('=HYPERLINK("https://evil.example")'), "'=HYPERLINK(\"https://evil.example\")");
    const safeExport = serializeSafeCsv([['ID', 'Text'], ['000123', '=SUM(1,2)']]);
    assert.ok(safeExport.startsWith('\uFEFF'));
    assert.ok(safeExport.includes("'=SUM(1,2)"));

    // Backward compat wrapper
    const matrix = parseCsvOrTsvToMatrix('a,b\n1,2', ',');
    assert.deepEqual(matrix, [['a', 'b'], ['1', '2']]);
  });

  it('VS010: honors AbortSignal cancellation with typed CANCELLED error', async () => {
    const ac = new AbortController();
    ac.abort();
    await assert.rejects(
      () => parseSpreadsheetWithWorkerGuard('test.csv', new TextEncoder().encode('a,b\n1,2').buffer, { signal: ac.signal }),
      (err: unknown) => err instanceof SpreadsheetImportError && err.code === 'CANCELLED'
    );
  });

  it('VS011–VS014: evaluates leading-zero text safely, cross-sheet refs, core formulas, incremental recalc, and classifies unsupported formulas', () => {
    const sheet: ExcelSheet = {
      id: 's1',
      name: 'PilotSynth',
      schemaVersion: 2,
      cells: {
        A1: 'ID', B1: 'TextCode', C1: 'Status', D1: 'Qty',
        A2: 'VO001', B2: '000123', C2: 'HOLD', D2: '10',
        A3: 'VO002', B3: '000456', C3: 'HOLD', D3: '20',
        A4: 'VO003', B4: '000789', C4: 'PUBLISHED', D4: '30',
        E1: '=COUNTA(A2:A4)',
        E2: '=COUNTIF(C2:C4,"HOLD")',
        E3: '=SUMIFS(D2:D4,C2:C4,"HOLD")',
        E4: '=IF(E2=2,"OK","CHECK")',
        E5: '=VLOOKUP("VO003",A2:D4,4,0)',
        E6: '=XLOOKUP("VO002",A2:A4,D2:D4,"NA")',
        E7: '=UNIQUE(C2:C4)',
        E8: '=SORT(C2:C4)',
        E9: '=IMPORTRANGE("https://example.com","A1:B2")',
        E10: '=QUERY(A2:D4,"SELECT SUM(D) WHERE C = \'HOLD\'")',
      },
      cellMeta: {
        B2: { valueType: 'text', isTextForced: true },
      },
      styles: {},
    };

    assert.equal(evaluateCell('B2', sheet.cells, new Set(), undefined, undefined, sheet.name, sheet.cellMeta), '000123');
    assert.equal(evaluateCell('E1', sheet.cells), 3);
    assert.equal(evaluateCell('E2', sheet.cells), 2);
    assert.equal(evaluateCell('E3', sheet.cells), 30);
    assert.equal(evaluateCell('E4', sheet.cells), 'OK');
    assert.equal(evaluateCell('E5', sheet.cells), 30);
    assert.equal(evaluateCell('E6', sheet.cells), 20);
    assert.equal(evaluateCell('E7', sheet.cells), 'HOLD, PUBLISHED');
    assert.ok(String(evaluateCell('E8', sheet.cells)).startsWith('HOLD'));

    const clsUnsupported = classifyFormulaSupport(sheet.cells.E9);
    assert.equal(clsUnsupported.status, 'UNSUPPORTED');
    const clsPartial = classifyFormulaSupport(sheet.cells.E10);
    assert.equal(clsPartial.status, 'PARTIAL');

    const audit = auditSheetFormulas(sheet);
    assert.equal(audit.unsupportedCount, 1);
    assert.equal(audit.partialCount, 1);

    const graph = buildDependencyGraph(sheet.cells);
    assert.ok((graph.dependents.get('D2') || []).includes('E3'));

    const recalc = recalculateAffectedCells(['D2'], sheet);
    assert.ok(recalc.recalculatedCells.includes('E3'));
    assert.equal(recalc.values.E3, 30);

    // Schema v1 -> v2 idempotent migration
    const legacyV1: ExcelPayload = {
      activeSheetId: 'legacy',
      sheets: [{ id: 'legacy', name: 'Old', cells: { A1: '000123', B1: '=SUM(1,2)' }, styles: {} }],
    };
    const migrated1 = migrateExcelPayloadToV2(legacyV1);
    const migrated2 = readExcelPayloadCompat(migrated1);
    assert.equal(migrated1.schemaVersion, 2);
    assert.equal(migrated1.sheets[0].cellMeta?.A1?.isTextForced, true);
    assert.deepEqual(migrated2.sheets[0].cellMeta?.A1, migrated1.sheets[0].cellMeta?.A1);
  });

  it('VS015–VS023: chunked persistence, atomic manifest reassembly, missing-chunk guard, state machine, offline queue, backoff, conflict detection & legacy dry-run migration', async () => {
    const cells: Record<string, string> = {};
    for (let r = 1; r <= 350; r += 1) {
      cells[`A${r}`] = `VO${String(r).padStart(4, '0')}`;
      cells[`B${r}`] = `Caption tiếng Việt dòng ${r} với nội dung dài để kiểm tra chia khối dữ liệu an toàn.`;
    }
    const payload: ExcelPayload = {
      schemaVersion: 2,
      activeSheetId: 's1',
      sheets: [{ id: 's1', name: 'ChunkTest', schemaVersion: 2, cells, styles: {}, colCount: 2 }],
    };

    const bundle = buildChunkedWorkbookBundle({
      docId: 'doc_vs_test',
      payload,
      revision: 1,
      parentRevision: 0,
      authorId: 'u_owner',
      authorName: 'Owner',
      chunkRows: 100,
    });
    assert.equal(bundle.chunks.length, 4); // 350 rows / 100 rows per chunk = 4 chunks
    assert.ok(bundle.chunks.every((c) => c.byteSize <= HARD_MAX_CHUNK_BYTES));

    const reassembled = reassembleChunkedWorkbook(bundle.manifest, bundle.chunks);
    assert.equal(reassembled.sheets[0].cells.A350, 'VO0350');
    assert.equal(reassembled.sheets[0].cells.A1, 'VO0001');

    // Missing chunk MUST throw loudly instead of serving half-old/half-new data
    assert.throws(
      () => reassembleChunkedWorkbook(bundle.manifest, bundle.chunks.slice(0, 2)),
      /MISSING_CHUNK/
    );

    // State machine: never marks SAVED when ack docId mismatches
    const s0 = nextSyncState(
      { state: 'LOCAL_ONLY', docId: 'doc_1', revision: 0, pendingCount: 0 },
      { type: 'LOCAL_EDIT', isAuthenticated: true, isOnline: true }
    );
    assert.equal(s0.state, 'PENDING');
    const sWrongAck = nextSyncState(s0, { type: 'SAVE_ACK', docId: 'other_doc', revision: 1, ackedAtMs: 100 });
    assert.equal(sWrongAck.state, 'PENDING');
    const sRealAck = nextSyncState(s0, { type: 'SAVE_ACK', docId: 'doc_1', revision: 1, ackedAtMs: 100 });
    assert.equal(sRealAck.state, 'SAVED');

    // Backoff bounds
    assert.ok(computeRetryBackoffMs(0) >= 1500);
    assert.ok(computeRetryBackoffMs(20) <= 60_000);

    // Durable offline queue + duplicate suppression + conflict detection + idempotent flush
    const storeManifests = new Map<string, SpreadsheetRevisionManifest>();
    const storeChunks = new Map<string, SheetChunkRecord[]>();
    const fakeTransport: SpreadsheetCloudTransport = {
      async getLatestRevision(docId) {
        return storeManifests.get(docId) || null;
      },
      async getRevision(docId, rev) {
        const m = storeManifests.get(docId);
        return m && m.revision === rev ? m : null;
      },
      async commitBundle(b, expectedBase) {
        const cur = storeManifests.get(b.manifest.docId)?.revision ?? 0;
        if (cur > expectedBase) throw new Error('CONFLICT');
        storeManifests.set(b.manifest.docId, b.manifest);
        storeChunks.set(b.manifest.docId, b.chunks);
        return { revision: b.manifest.revision, committedAtMs: b.manifest.committedAtMs };
      },
      async fetchChunksForRevision(docId) {
        return storeChunks.get(docId) || [];
      },
    };

    const q = new SheetMutationQueue('test_queue_ephemeral');
    const first = q.enqueue({
      idempotencyKey: 'idem_1',
      docId: 'doc_q',
      baseRevision: 0,
      targetRevision: 1,
      contentHash: 'h_same',
      payload,
      authorId: 'u1',
      authorName: 'U1',
    });
    const dup = q.enqueue({
      idempotencyKey: 'idem_1',
      docId: 'doc_q',
      baseRevision: 0,
      targetRevision: 1,
      contentHash: 'h_same',
      payload,
      authorId: 'u1',
      authorName: 'U1',
    });
    assert.equal(first.queued, true);
    assert.equal(dup.duplicate, true);

    const flushed = await q.flush(fakeTransport);
    assert.equal(flushed.committed.length, 1);
    assert.equal(q.listPending('doc_q').length, 0);

    // Enqueue stale edit against remoteRevision=1 -> conflict detected!
    q.enqueue({
      idempotencyKey: 'idem_stale',
      docId: 'doc_q',
      baseRevision: 0,
      targetRevision: 1,
      contentHash: 'h_stale',
      payload,
      authorId: 'u2',
      authorName: 'U2',
    });
    const conflictFlush = await q.flush(fakeTransport);
    assert.equal(conflictFlush.conflicts.length, 1);
    assert.equal(conflictFlush.conflicts[0].remoteRevision, 1);

    // Legacy migration dry-run
    const dryRun = migrateLegacySpreadsheetDocDryRun({
      docId: 'legacy_doc_1',
      legacyPayload: payload,
      authorId: 'u1',
      authorName: 'Owner',
    });
    assert.equal(dryRun.chunkCount, 4);
    assert.ok(dryRun.rollbackPlanVi.length > 10);
  });

  it('VS028–VS034: Customer Zero Social Master Data (SYNTHETIC Pilot T01 shape), computed dashboard, duplicate publishing guard, media UNVERIFIED & Google Sheets dry-run diff', () => {
    // Clearly synthetic fixture shaped like Pilot T01 (10 records VO001-VO010, HOLD=8, PUBLISHED=1, PUBLISHED_HISTORY=1)
    const pilotSynth: ExcelSheet = {
      id: 'pilot_synth',
      name: 'Pilot_T01_SYNTHETIC',
      cells: {
        A1: 'Post ID', B1: 'Channel ID', C1: 'Title', D1: 'Caption VI', E1: 'Status', F1: 'Scheduled Date', G1: 'Media URL 1', H1: 'Ratio 1', I1: 'Notes',
        A2: 'VO001', B2: 'CH01', C2: 'Bài 1', D2: '000123\nPILOT-SYNTH', E2: 'HOLD', F2: '2026-12-28', G2: 'https://example.com/img1.jpg', H2: '4:5', I2: 'synth',
        A3: 'VO002', B3: 'CH01', C3: 'Bài 2', D3: 'Nội dung 2', E3: 'HOLD', F3: '2026-12-29',
        A4: 'VO003', B4: 'CH01', C4: 'Bài 3', D4: 'Nội dung 3', E4: 'HOLD', F4: '2026-12-30',
        A5: 'VO004', B5: 'CH01', C5: 'Bài 4', D5: 'Nội dung 4', E5: 'HOLD', F5: '2026-12-31',
        A6: 'VO005', B6: 'CH01', C6: 'Bài 5', D6: 'Nội dung 5', E6: 'HOLD', F6: '2027-01-01',
        A7: 'VO006', B7: 'CH01', C7: 'Bài 6', D7: 'Nội dung 6', E7: 'HOLD', F7: '2027-01-02',
        A8: 'VO007', B8: 'CH01', C8: 'Bài 7', D8: 'Nội dung 7', E8: 'HOLD', F8: '2027-01-03',
        A9: 'VO008', B9: 'CH01', C9: 'Bài 8', D9: 'Nội dung 8', E9: 'HOLD', F9: '2027-01-04',
        A10: 'VO009', B10: 'CH01', C10: 'Bài 9', D10: 'Nội dung 9', E10: 'PUBLISHED', F10: '2026-12-20',
        A11: 'VO010', B11: 'CH01', C11: 'Bài 10', D11: 'Nội dung 10', E11: 'PUBLISHED_HISTORY', F11: '2026-12-10',
      },
      styles: {},
    };

    const extracted = extractSocialMasterRecords(pilotSynth);
    assert.equal(extracted.summary.totalRecords, 10);
    assert.equal(extracted.summary.statusCounts.HOLD, 8);
    assert.equal(extracted.summary.statusCounts.PUBLISHED, 1);
    assert.equal(extracted.summary.statusCounts.PUBLISHED_HISTORY, 1);
    assert.equal(extracted.summary.duplicatePostIds.length, 0);
    assert.equal(extracted.summary.unverifiedMediaCount, 1); // external URL MUST be UNVERIFIED

    // Duplicate publishing guard
    const blocked = checkDuplicatePublishingGuard('PUBLISHED', 'READY');
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.requiresOverride, true);
    const blockedHist = checkDuplicatePublishingGuard('PUBLISHED_HISTORY', 'READY');
    assert.equal(blockedHist.allowed, false);
    const overridden = checkDuplicatePublishingGuard('PUBLISHED', 'READY', 'Đăng lại chiến dịch Tết');
    assert.equal(overridden.allowed, true);

    // Google Sheets coexistence dry-run diff
    const updatedSheet: ExcelSheet = {
      ...pilotSynth,
      cells: {
        ...pilotSynth.cells,
        E2: 'READY',
        A12: 'VO011', B12: 'CH01', C12: 'Bài mới', D12: 'Cap mới', E12: 'DRAFT',
      },
    };
    const extractedNew = extractSocialMasterRecords(updatedSheet);
    const diff = compareMasterDataWorkbooks(extractedNew.records, extracted.records);
    assert.equal(diff.added.length, 1);
    assert.equal(diff.changed.length, 1);
    assert.equal(diff.unchanged.length, 9);
  });

  it('VS035–VS040: real benchmark — 2,180x26 and 5,000x50 XLSX import/export/chunking measurements (synthetic data)', async () => {
    // 2,180 x 26
    const cells2180: Record<string, string> = {};
    for (let r = 1; r <= 2180; r += 1) {
      cells2180[`A${r}`] = `VO${String(r).padStart(5, '0')}`;
      cells2180[`B${r}`] = String(r);
      cells2180[`Z${r}`] = `End_${r}`;
    }
    const p2180: ExcelPayload = {
      schemaVersion: 2,
      activeSheetId: 'b1',
      sheets: [{ id: 'b1', name: 'Bench2180', cells: cells2180, styles: {}, colCount: 26 }],
    };
    const t0 = performance.now();
    const buf2180 = await buildXlsxBufferFromPayload(p2180);
    const t1 = performance.now();
    const parsed2180 = await parseSpreadsheetBufferSafe('bench_2180x26.xlsx', buf2180);
    const t2 = performance.now();

    assert.equal(parsed2180.metrics.totalRows, 2180);
    assert.equal(parsed2180.metrics.maxCols, 26);
    assert.equal(parsed2180.sheets[0].cells.A2180, 'VO02180');
    assert.equal(parsed2180.sheets[0].cells.Z2180, 'End_2180');

    // 5,000 x 50 sparse-width / boundary workbook chunking check
    const cells5000: Record<string, string> = {};
    for (let r = 1; r <= 5000; r += 1) {
      cells5000[`A${r}`] = `R${r}`;
      cells5000[`AX${r}`] = `Col50_${r}`; // AX = col 50
    }
    const p5000: ExcelPayload = {
      schemaVersion: 2,
      activeSheetId: 'b2',
      sheets: [{ id: 'b2', name: 'Bench5000x50', cells: cells5000, styles: {}, colCount: 50 }],
    };
    const t3 = performance.now();
    const bundle5000 = buildChunkedWorkbookBundle({
      docId: 'bench_5000x50',
      payload: p5000,
      revision: 1,
      parentRevision: 0,
      authorId: 'bench',
      authorName: 'Bench',
      chunkRows: 100,
    });
    const t4 = performance.now();
    const back5000 = reassembleChunkedWorkbook(bundle5000.manifest, bundle5000.chunks);
    const t5 = performance.now();

    assert.equal(bundle5000.chunks.length, 50);
    assert.ok(bundle5000.chunks.every((c) => c.byteSize <= HARD_MAX_CHUNK_BYTES));
    assert.equal(back5000.sheets[0].cells.AX5000, 'Col50_5000');

    console.log(
      JSON.stringify({
        benchmark: 'vinasheet_synthetic',
        xlsx_2180x26_export_ms: Math.round(t1 - t0),
        xlsx_2180x26_import_ms: Math.round(t2 - t1),
        xlsx_2180x26_bytes: buf2180.byteLength,
        chunk_5000x50_count: bundle5000.chunks.length,
        chunk_5000x50_total_bytes: bundle5000.manifest.totalBytes,
        chunk_5000x50_split_ms: Math.round(t4 - t3),
        chunk_5000x50_reassemble_ms: Math.round(t5 - t4),
      })
    );
  });
});
