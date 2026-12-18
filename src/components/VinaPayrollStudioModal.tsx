import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Calculator,
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload } from '../types';
import { getActiveBrandKit } from '../utils/brandKitStore';

interface VinaPayrollStudioModalProps {
  lang: AppLanguage;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onClose: () => void;
}

type RegionCode = 1 | 2 | 3 | 4;

interface PayrollEmployee {
  id: string;
  code: string;
  name: string;
  role: string;
  gross: number;
  dependents: number;
  region: RegionCode;
}

const REGION_MIN_WAGE: Record<RegionCode, number> = {
  1: 4_960_000,
  2: 4_410_000,
  3: 3_860_000,
  4: 3_450_000,
};
const BASE_SALARY_CAP = 2_340_000 * 20; // 46,800,000 VND
const PERSONAL_DEDUCTION = 11_000_000;
const DEPENDENT_DEDUCTION = 4_400_000;

export interface PayrollCalcResult {
  gross: number;
  bhxh: number;
  bhyt: number;
  bhtn: number;
  totalInsurance: number;
  incomeBeforeTax: number;
  taxableIncome: number;
  pit: number;
  net: number;
  employerCost: number;
}

function calcProgressivePit(taxable: number): number {
  if (taxable <= 0) return 0;
  const brackets: [number, number][] = [
    [5_000_000, 0.05],
    [5_000_000, 0.1],
    [8_000_000, 0.15],
    [14_000_000, 0.2],
    [20_000_000, 0.25],
    [28_000_000, 0.3],
    [Infinity, 0.35],
  ];
  let rem = taxable;
  let tax = 0;
  for (const [span, rate] of brackets) {
    const slice = Math.min(rem, span);
    tax += slice * rate;
    rem -= slice;
    if (rem <= 0) break;
  }
  return Math.round(tax);
}

function computeGrossToNet(gross: number, dependents: number, region: RegionCode): PayrollCalcResult {
  const safeGross = Math.max(0, Math.round(gross));
  const insBase = Math.min(safeGross, BASE_SALARY_CAP);
  const bhtnBase = Math.min(safeGross, REGION_MIN_WAGE[region] * 20);
  const bhxh = Math.round(insBase * 0.08);
  const bhyt = Math.round(insBase * 0.015);
  const bhtn = Math.round(bhtnBase * 0.01);
  const totalInsurance = bhxh + bhyt + bhtn;
  const incomeBeforeTax = Math.max(0, safeGross - totalInsurance);
  const taxableIncome = Math.max(
    0,
    incomeBeforeTax - PERSONAL_DEDUCTION - Math.max(0, dependents) * DEPENDENT_DEDUCTION
  );
  const pit = calcProgressivePit(taxableIncome);
  const net = Math.max(0, incomeBeforeTax - pit);
  // Employer statutory contributions: BHXH 17.5% + BHYT 3% + BHTN 1% + Trade union 2% = ~21.5%..23.5%
  const employerCost = safeGross + Math.round(insBase * 0.205 + bhtnBase * 0.01);
  return { gross: safeGross, bhxh, bhyt, bhtn, totalInsurance, incomeBeforeTax, taxableIncome, pit, net, employerCost };
}

function solveNetToGross(targetNet: number, dependents: number, region: RegionCode): PayrollCalcResult {
  let lo = Math.max(0, targetNet);
  let hi = Math.max(10_000_000, targetNet * 1.85 + 5_000_000);
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const res = computeGrossToNet(mid, dependents, region);
    if (res.net < targetNet) lo = mid;
    else hi = mid;
  }
  return computeGrossToNet(Math.round((lo + hi) / 2), dependents, region);
}

function fmtVnd(n: number): string {
  return Math.round(n).toLocaleString('vi-VN');
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const DEFAULT_EMPLOYEES: PayrollEmployee[] = [
  { id: 'e1', code: 'NV01', name: 'Nguyễn Minh Anh', role: 'Trưởng phòng Kinh doanh', gross: 32_000_000, dependents: 1, region: 1 },
  { id: 'e2', code: 'NV02', name: 'Trần Quốc Bảo', role: 'Kỹ sư Phần mềm', gross: 28_000_000, dependents: 0, region: 1 },
  { id: 'e3', code: 'NV03', name: 'Lê Thị Thu Hà', role: 'Kế toán Tổng hợp', gross: 22_000_000, dependents: 2, region: 1 },
  { id: 'e4', code: 'NV04', name: 'Phạm Đức Mạnh', role: 'Chuyên viên Vận hành', gross: 16_500_000, dependents: 0, region: 1 },
];

export const VinaPayrollStudioModal: React.FC<VinaPayrollStudioModalProps> = ({
  lang,
  onCreateExcelDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const brandKit = getActiveBrandKit();

  const [tab, setTab] = useState<'single' | 'batch'>('single');
  // Single calculator
  const [mode, setMode] = useState<'gross_to_net' | 'net_to_gross'>('gross_to_net');
  const [inputAmount, setInputAmount] = useState<number>(25_000_000);
  const [dependents, setDependents] = useState<number>(1);
  const [region, setRegion] = useState<RegionCode>(1);

  // Batch payroll
  const [periodLabel, setPeriodLabel] = useState(
    `${String(new Date().getMonth() + 1).padStart(2, '0')}/${new Date().getFullYear()}`
  );
  const [employees, setEmployees] = useState<PayrollEmployee[]>(DEFAULT_EMPLOYEES);
  const [exportingZip, setExportingZip] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const singleResult = useMemo(
    () =>
      mode === 'gross_to_net'
        ? computeGrossToNet(inputAmount, dependents, region)
        : solveNetToGross(inputAmount, dependents, region),
    [mode, inputAmount, dependents, region]
  );

  const batchComputed = useMemo(
    () => employees.map((emp) => ({ emp, calc: computeGrossToNet(emp.gross, emp.dependents, emp.region) })),
    [employees]
  );

  const batchTotals = useMemo(
    () =>
      batchComputed.reduce(
        (acc, row) => ({
          gross: acc.gross + row.calc.gross,
          ins: acc.ins + row.calc.totalInsurance,
          pit: acc.pit + row.calc.pit,
          net: acc.net + row.calc.net,
          employer: acc.employer + row.calc.employerCost,
        }),
        { gross: 0, ins: 0, pit: 0, net: 0, employer: 0 }
      ),
    [batchComputed]
  );

  const handleExportPayrollSheet = () => {
    const cells: Record<string, string> = {
      A1: 'Mã NV',
      B1: 'Họ và Tên',
      C1: 'Chức vụ',
      D1: 'Lương Gross',
      E1: 'Người PT',
      F1: 'BHXH/YT/TN (10.5%)',
      G1: 'Thuế TNCN',
      H1: 'Thực lĩnh (Net)',
      I1: 'Tổng chi DN',
    };
    const styles: ExcelPayload['sheets'][0]['styles'] = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'H1', 'I1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#1e293b', color: '#ffffff' };
    });

    batchComputed.forEach(({ emp, calc }, idx) => {
      const r = idx + 2;
      cells[`A${r}`] = emp.code;
      cells[`B${r}`] = emp.name;
      cells[`C${r}`] = emp.role;
      cells[`D${r}`] = String(calc.gross);
      cells[`E${r}`] = String(emp.dependents);
      cells[`F${r}`] = String(calc.totalInsurance);
      cells[`G${r}`] = String(calc.pit);
      cells[`H${r}`] = String(calc.net);
      cells[`I${r}`] = String(calc.employerCost);
      ['D', 'F', 'G', 'H', 'I'].forEach((c) => {
        styles[`${c}${r}`] = { format: 'vnd', align: 'right' };
      });
    });

    const sumRow = batchComputed.length + 2;
    cells[`C${sumRow}`] = 'TỔNG CỘNG';
    ['D', 'F', 'G', 'H', 'I'].forEach((c) => {
      cells[`${c}${sumRow}`] = `=SUM(${c}2:${c}${sumRow - 1})`;
      styles[`${c}${sumRow}`] = { bold: true, format: 'vnd', align: 'right', color: '#059669' };
    });
    styles[`C${sumRow}`] = { bold: true };

    onCreateExcelDoc(
      `Bảng lương Kỳ ${periodLabel}`,
      {
        sheets: [{ id: 'payroll_sheet', name: `Lương ${periodLabel.replace('/', '-')}`, cells, styles, freezeRow1: true }],
        activeSheetId: 'payroll_sheet',
      },
      'Lương & BHXH'
    );
    onClose();
  };

  const handleExportPayslipsZip = async () => {
    if (batchComputed.length === 0) return;
    setExportingZip(true);
    try {
      const zip = new JSZip();
      batchComputed.forEach(({ emp, calc }, idx) => {
        const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"/><title>Phiếu lương ${escapeHtml(emp.name)} - ${escapeHtml(periodLabel)}</title><style>body{font-family:Arial,sans-serif;max-width:680px;margin:20px auto;color:#0f172a;padding:24px;border:1px solid #cbd5e1;}table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px;}td,th{border:1px solid #cbd5e1;padding:7px 10px;}th{background:#f1f5f9;text-align:left;}</style></head><body>
<div style="border-bottom:2px solid ${escapeHtml(brandKit.primaryColor)};padding-bottom:10px;">
  <div style="font-weight:800;font-size:13px;color:${escapeHtml(brandKit.primaryColor)};">${escapeHtml(brandKit.companyName)}</div>
  <div style="font-size:11px;color:#64748b;">MST: ${escapeHtml(brandKit.taxCode)} · Kỳ lương: ${escapeHtml(periodLabel)}</div>
</div>
<h2 style="text-align:center;margin:14px 0 8px;">PHIẾU LƯƠNG CÁ NHÂN (PAYSLIP)</h2>
<p style="font-size:13px;"><strong>Mã NV:</strong> ${escapeHtml(emp.code)} · <strong>Họ tên:</strong> ${escapeHtml(emp.name)} · <strong>Chức vụ:</strong> ${escapeHtml(emp.role)} · <strong>Người phụ thuộc:</strong> ${emp.dependents}</p>
<table>
  <tr><th>Khoản mục</th><th style="text-align:right;">Số tiền (VNĐ)</th></tr>
  <tr><td>Lương Gross thỏa thuận</td><td style="text-align:right;font-weight:700;">${fmtVnd(calc.gross)}</td></tr>
  <tr><td>BHXH (8%)</td><td style="text-align:right;">-${fmtVnd(calc.bhxh)}</td></tr>
  <tr><td>BHYT (1.5%)</td><td style="text-align:right;">-${fmtVnd(calc.bhyt)}</td></tr>
  <tr><td>BHTN (1%)</td><td style="text-align:right;">-${fmtVnd(calc.bhtn)}</td></tr>
  <tr><td>Thuế TNCN (lũy tiến 7 bậc)</td><td style="text-align:right;">-${fmtVnd(calc.pit)}</td></tr>
  <tr style="background:#ecfdf5;"><td style="font-weight:800;">THỰC LĨNH (NET)</td><td style="text-align:right;font-weight:800;color:#047857;font-size:15px;">${fmtVnd(calc.net)} VNĐ</td></tr>
</table>
<p style="margin-top:18px;font-size:11px;color:#64748b;">Tài liệu bảo mật cá nhân · Xuất từ VinaOffice Payroll Studio.</p>
</body></html>`;
        const safeName = emp.name
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[đĐ]/g, 'd')
          .replace(/[^a-zA-Z0-9]+/g, '_');
        zip.file(`${String(idx + 1).padStart(2, '0')}_PhieuLuong_${emp.code}_${safeName}.html`, html);
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PhieuLuong_Ky_${periodLabel.replace('/', '-')}_${batchComputed.length}NV.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMsg(
        isVi
          ? `Đã đóng gói ${batchComputed.length} phiếu lương cá nhân vào tệp ZIP!`
          : `Exported ${batchComputed.length} individual payslips to ZIP!`
      );
    } finally {
      setExportingZip(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Calculator className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Studio Tính Lương Net ↔ Gross · BHXH & Phiếu lương ZIP' : 'VN Payroll Net ↔ Gross & Batch Payslips ZIP'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Chuẩn thuế TNCN 7 bậc · Giảm trừ 11tr / 4.4tr · Trần BHXH & Vùng I–IV · 0đ'
                  : '7-bracket VN PIT · 11M/4.4M deductions · Regional caps · 0đ'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setTab('single')}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  tab === 'single' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                }`}
              >
                {isVi ? 'Tính 1 người' : 'Single Calc'}
              </button>
              <button
                type="button"
                onClick={() => setTab('batch')}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  tab === 'batch' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                }`}
              >
                {isVi ? `Bảng lương (${employees.length} NV)` : `Payroll (${employees.length})`}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isVi ? 'Đóng' : 'Close'}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {tab === 'single' ? (
          <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-5 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('gross_to_net')}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    mode === 'gross_to_net'
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Gross → Net
                </button>
                <button
                  type="button"
                  onClick={() => setMode('net_to_gross')}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    mode === 'net_to_gross'
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Net → Gross
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {mode === 'gross_to_net' ? 'Thu nhập Gross (VNĐ)' : 'Thu nhập Thực lĩnh Net mong muốn (VNĐ)'}
                </label>
                <input
                  type="number"
                  step={500_000}
                  value={inputAmount}
                  onChange={(e) => setInputAmount(Number(e.target.value) || 0)}
                  className="w-full text-base font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isVi ? 'Người phụ thuộc' : 'Dependents'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={dependents}
                    onChange={(e) => setDependents(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isVi ? 'Vùng lương tối thiểu' : 'Region'}
                  </label>
                  <select
                    value={region}
                    onChange={(e) => setRegion(Number(e.target.value) as RegionCode)}
                    className="w-full text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-slate-900 dark:text-white"
                  >
                    <option value={1}>Vùng I (4.960.000₫)</option>
                    <option value={2}>Vùng II (4.410.000₫)</option>
                    <option value={3}>Vùng III (3.860.000₫)</option>
                    <option value={4}>Vùng IV (3.450.000₫)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="md:col-span-7 space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                  <div className="text-[11px] text-slate-500">Lương Gross</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {fmtVnd(singleResult.gross)}₫
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">Thực lĩnh (Net)</div>
                  <div className="text-base font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {fmtVnd(singleResult.net)}₫
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                  <div className="text-[11px] text-slate-500">Tổng chi DN</div>
                  <div className="text-base font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                    {fmtVnd(singleResult.employerCost)}₫
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden text-xs">
                <table className="w-full">
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    <tr>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">BHXH (8%)</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold">-{fmtVnd(singleResult.bhxh)}₫</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">BHYT (1.5%)</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold">-{fmtVnd(singleResult.bhyt)}₫</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">BHTN (1%)</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold">-{fmtVnd(singleResult.bhtn)}₫</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">Thu nhập tính thuế TNCN</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold">{fmtVnd(singleResult.taxableIncome)}₫</td>
                    </tr>
                    <tr className="bg-rose-50/50 dark:bg-rose-950/20">
                      <td className="px-3 py-2 font-semibold text-rose-700 dark:text-rose-300">Thuế TNCN phải nộp</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-rose-700 dark:text-rose-300">
                        -{fmtVnd(singleResult.pit)}₫
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">{isVi ? 'Kỳ lương:' : 'Period:'}</span>
                <input
                  type="text"
                  value={periodLabel}
                  onChange={(e) => setPeriodLabel(e.target.value)}
                  className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-semibold"
                />
                <span className="text-slate-500">
                  · {isVi ? 'Tổng Net:' : 'Total Net:'} <strong className="text-emerald-600">{fmtVnd(batchTotals.net)}₫</strong> ·{' '}
                  {isVi ? 'Tổng chi DN:' : 'Employer:'} <strong className="text-blue-600">{fmtVnd(batchTotals.employer)}₫</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEmployees((prev) => [
                    ...prev,
                    {
                      id: `e_${Date.now()}`,
                      code: `NV${String(prev.length + 1).padStart(2, '0')}`,
                      name: `Nhân sự ${prev.length + 1}`,
                      role: 'Chuyên viên',
                      gross: 18_000_000,
                      dependents: 0,
                      region: 1,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                {isVi ? 'Thêm nhân sự' : 'Add Employee'}
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                  <tr>
                    <th className="text-left px-2 py-2">Mã</th>
                    <th className="text-left px-2 py-2">Họ tên</th>
                    <th className="text-left px-2 py-2">Chức vụ</th>
                    <th className="text-right px-2 py-2">Lương Gross</th>
                    <th className="text-center px-2 py-2">NPT</th>
                    <th className="text-right px-2 py-2">BHXH/YT/TN</th>
                    <th className="text-right px-2 py-2">Thuế TNCN</th>
                    <th className="text-right px-2 py-2 text-emerald-700 dark:text-emerald-400">Thực lĩnh Net</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {batchComputed.map(({ emp, calc }) => (
                    <tr key={emp.id}>
                      <td className="px-2 py-1.5">
                        <input
                          value={emp.code}
                          onChange={(e) =>
                            setEmployees((p) => p.map((x) => (x.id === emp.id ? { ...x, code: e.target.value } : x)))
                          }
                          className="w-14 bg-transparent font-mono font-semibold"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          value={emp.name}
                          onChange={(e) =>
                            setEmployees((p) => p.map((x) => (x.id === emp.id ? { ...x, name: e.target.value } : x)))
                          }
                          className="w-36 bg-transparent font-semibold text-slate-900 dark:text-white"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          value={emp.role}
                          onChange={(e) =>
                            setEmployees((p) => p.map((x) => (x.id === emp.id ? { ...x, role: e.target.value } : x)))
                          }
                          className="w-32 bg-transparent text-slate-600 dark:text-slate-300"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-right">
                        <input
                          type="number"
                          step={500_000}
                          value={emp.gross}
                          onChange={(e) =>
                            setEmployees((p) =>
                              p.map((x) => (x.id === emp.id ? { ...x, gross: Number(e.target.value) || 0 } : x))
                            )
                          }
                          className="w-28 bg-transparent text-right font-mono font-semibold"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={10}
                          value={emp.dependents}
                          onChange={(e) =>
                            setEmployees((p) =>
                              p.map((x) => (x.id === emp.id ? { ...x, dependents: Math.max(0, Number(e.target.value) || 0) } : x))
                            )
                          }
                          className="w-10 bg-transparent text-center font-mono"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono text-slate-500">{fmtVnd(calc.totalInsurance)}</td>
                      <td className="px-2 py-1.5 text-right font-mono text-rose-600">{fmtVnd(calc.pit)}</td>
                      <td className="px-2 py-1.5 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {fmtVnd(calc.net)}
                      </td>
                      <td className="px-1 text-center">
                        <button
                          type="button"
                          onClick={() => setEmployees((p) => (p.length > 1 ? p.filter((x) => x.id !== emp.id) : p))}
                          className="text-slate-400 hover:text-rose-500 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{statusMsg}</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportPayrollSheet}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              {isVi ? 'Xuất Bảng lương VinaSheet (=SUM)' : 'Export Payroll VinaSheet'}
            </button>
            <button
              type="button"
              disabled={exportingZip}
              onClick={handleExportPayslipsZip}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm disabled:opacity-40"
            >
              {exportingZip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              {isVi ? `Xuất ${employees.length} Phiếu lương ZIP` : `Export ${employees.length} Payslips ZIP`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
