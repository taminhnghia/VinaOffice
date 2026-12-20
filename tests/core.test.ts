import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  ECOSYSTEM_PRODUCTS,
  SMART_TOOL_CHAINS,
  getAllRegisteredTools,
  getRegistryStats,
  getRelatedTools,
  getToolById,
  getToolDeepLink,
  normalizeViText,
  searchRegisteredTools,
} from '../src/services/toolRegistry.ts';
import { sanitizeDocumentHtml } from '../src/utils/sanitizeHtml.ts';
import {
  calculateVnPitTax,
  colIndexToLetter,
  evaluateCell,
  expandRange,
  letterToColIndex,
  numberToVietnameseWords,
  parseCellRef,
} from '../src/utils/formulaEngine.ts';
import {
  processNetVietKeystroke,
  stripVietnameseDiacritics,
  transformTextCase,
} from '../src/utils/netVietEngine.ts';
import {
  normalizeVietnameseTypography,
  removeVietnameseDiacritics,
  tcvn3ToUnicode,
  unicodeToTcvn3,
} from '../src/utils/vietnameseTextUtils.ts';

describe('Tool Registry Engine', () => {
  it('stays in exact 1:1 parity with ALL_UTILITIES in OfficeUtilitiesDirectory.tsx', () => {
    const dirPath = path.resolve(process.cwd(), 'src/components/OfficeUtilitiesDirectory.tsx');
    const source = fs.readFileSync(dirPath, 'utf8');
    const match = source.match(/export const ALL_UTILITIES[\s\S]*?=\s*\[([\s\S]*?)\n\];/);
    assert.ok(match, 'ALL_UTILITIES array must exist in OfficeUtilitiesDirectory.tsx');

    const sourceIds = [...match[1].matchAll(/\bid:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    const registryTools = getAllRegisteredTools();
    const registryIds = registryTools.map((t) => t.id);

    assert.equal(new Set(sourceIds).size, sourceIds.length, 'Source ALL_UTILITIES must have unique IDs');
    assert.equal(new Set(registryIds).size, registryIds.length, 'Registry must have unique IDs');
    assert.deepEqual(
      [...registryIds].sort(),
      [...sourceIds].sort(),
      'Registry IDs must match OfficeUtilitiesDirectory ALL_UTILITIES exactly'
    );
  });

  it('computes consistent stats summing to total tools', () => {
    const stats = getRegistryStats();
    const catSum =
      stats.byCategory.drafting +
      stats.byCategory.finance +
      stats.byCategory.legal +
      stats.byCategory.pdf_data +
      stats.byCategory.team;
    const modeSum =
      stats.byProcessingMode.local +
      stats.byProcessingMode.cloud +
      stats.byProcessingMode.hybrid;

    assert.equal(stats.total, 75);
    assert.equal(catSum, stats.total);
    assert.equal(modeSum, stats.total);
    assert.ok(stats.productsCount === ECOSYSTEM_PRODUCTS.length);
    assert.ok(stats.smartChainsCount === SMART_TOOL_CHAINS.length);
  });

  it('supports Vietnamese diacritic-insensitive search including đ/Đ', () => {
    assert.equal(normalizeViText('Phòng họp Đặc biệt'), 'phong hop dac biet');
    const meetResults = searchRegisteredTools('phong hop video');
    assert.ok(meetResults.some((t) => t.id === 'vina_meet_room'));

    const payrollResults = searchRegisteredTools('tinh luong');
    assert.ok(payrollResults.some((t) => t.id === 'vina_payroll_studio'));

    const filteredLocal = searchRegisteredTools('', { processingMode: 'local' });
    assert.ok(filteredLocal.length > 0);
    assert.ok(filteredLocal.every((t) => t.processingMode === 'local'));
  });

  it('respects Admin CMS disabledToolIds feature flags', () => {
    const all = getAllRegisteredTools();
    const disabled = ['vina_meet_room', 'word_to_pdf'];
    const active = getAllRegisteredTools(disabled);
    assert.equal(active.length, all.length - 2);
    assert.equal(active.some((t) => t.id === 'vina_meet_room'), false);
    assert.equal(active.some((t) => t.id === 'word_to_pdf'), false);
  });

  it('keeps all smart tool chains referencing valid registered tool IDs and generates deep links', () => {
    for (const chain of SMART_TOOL_CHAINS) {
      assert.ok(chain.toolIds.length >= 2);
      for (const id of chain.toolIds) {
        assert.ok(getToolById(id), `Chain ${chain.id} references unknown tool ID: ${id}`);
      }
    }
    const related = getRelatedTools('vina_meet_room', 4);
    assert.ok(related.length >= 2);
    assert.ok(related.every((t) => t.id !== 'vina_meet_room'));
    assert.equal(getToolDeepLink('word_to_pdf'), '/?section=utilities&tool=word_to_pdf');
  });
});

describe('Security — sanitizeDocumentHtml', () => {
  it('strips scripts, iframes, inline event handlers, and dangerous URLs', () => {
    const dirty =
      '<p onclick="alert(1)">Hello <strong>Vina</strong></p>' +
      '<script>alert("xss")</script>' +
      '<iframe src="https://evil.example"></iframe>' +
      '<a href="javascript:alert(2)">Bad</a>' +
      '<img src="data:text/html,<script>alert(3)</script>" onerror="alert(4)" />';
    const clean = sanitizeDocumentHtml(dirty);

    assert.ok(clean.includes('<strong>Vina</strong>'));
    assert.equal(/<script/i.test(clean), false);
    assert.equal(/<iframe/i.test(clean), false);
    assert.equal(/onclick=/i.test(clean), false);
    assert.equal(/onerror=/i.test(clean), false);
    assert.equal(/javascript:/i.test(clean), false);
    assert.equal(/data:text\/html/i.test(clean), false);
  });
});

describe('VinaSheet Formula Engine', () => {
  it('converts column indices and parses cell references accurately', () => {
    assert.equal(colIndexToLetter(0), 'A');
    assert.equal(colIndexToLetter(25), 'Z');
    assert.equal(colIndexToLetter(26), 'AA');
    assert.equal(letterToColIndex('AA'), 26);
    assert.deepEqual(parseCellRef('C12'), { col: 2, row: 12 });
    assert.equal(parseCellRef('invalid'), null);
    assert.deepEqual(expandRange('A1', 'B2'), ['A1', 'B1', 'A2', 'B2']);
  });

  it('evaluates SUM, IF, arithmetic and detects circular references', () => {
    const cells: Record<string, string> = {
      A1: '10',
      A2: '20',
      A3: '30',
      B1: '=SUM(A1:A3)',
      B2: '=IF(B1>=60,"DAT","CHUA")',
      C1: '=C2',
      C2: '=C1',
    };
    assert.equal(evaluateCell('B1', cells), 60);
    assert.equal(evaluateCell('B2', cells), 'DAT');
    assert.equal(evaluateCell('C1', cells), '#CYCLE!');
  });

  it('calculates Vietnamese 7-bracket PIT tax correctly', () => {
    assert.equal(calculateVnPitTax(0), 0);
    assert.equal(calculateVnPitTax(-1_000_000), 0);
    // 5M * 5% = 250,000
    assert.equal(calculateVnPitTax(5_000_000), 250_000);
    // 10M = 5M*5% + 5M*10% = 750,000
    assert.equal(calculateVnPitTax(10_000_000), 750_000);
    // 18M = 750,000 + 8M*15% = 1,950,000
    assert.equal(calculateVnPitTax(18_000_000), 1_950_000);
  });

  it('spells Vietnamese currency numbers in words', () => {
    const words = numberToVietnameseWords(1_500_000).toLowerCase();
    assert.ok(words.includes('một triệu'));
    assert.ok(words.includes('năm trăm nghìn') || words.includes('năm trăm ngàn'));
  });
});

describe('NetViet & Vietnamese Text Engines', () => {
  it('strips diacritics and transforms text case properly', () => {
    assert.equal(stripVietnameseDiacritics('Đà Nẵng Việt Nam'), 'Da Nang Viet Nam');
    assert.equal(removeVietnameseDiacritics('Hồ Chí Minh'), 'Ho Chi Minh');
    assert.equal(transformTextCase('vinaoffice ai', 'upper'), 'VINAOFFICE AI');
  });

  it('processes basic Telex keystrokes accurately', () => {
    const dStep = processNetVietKeystroke('d', 'd', { method: 'telex', toneStyle: 'modern' });
    assert.equal(dStep.word, 'đ');

    const aStep = processNetVietKeystroke('vie', 'e', { method: 'telex', toneStyle: 'modern' });
    assert.equal(aStep.word, 'viê');

    const toneStep = processNetVietKeystroke('viêt', 'j', { method: 'telex', toneStyle: 'modern' });
    assert.equal(toneStep.word, 'việt');
  });

  it('round-trips Unicode <-> TCVN3 and normalizes Vietnamese typography', () => {
    const sample = 'Cộng hòa xã hội chủ nghĩa Việt Nam';
    const tcvn = unicodeToTcvn3(sample);
    assert.notEqual(tcvn, sample);
    assert.equal(tcvn3ToUnicode(tcvn), sample);
    assert.equal(normalizeVietnameseTypography('Xin   chào  ,  thế giới !'), 'Xin chào, thế giới!');
  });
});
