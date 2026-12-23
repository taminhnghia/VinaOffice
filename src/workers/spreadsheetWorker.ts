import {
  parseSpreadsheetBufferSafe,
  type ParsedSpreadsheetWorkbook,
} from '../utils/safeXlsxAdapter';

export interface SpreadsheetWorkerGuardOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  maxRows?: number;
  maxCols?: number;
}

/**
 * Guarded spreadsheet parsing entrypoint with timeout and AbortSignal cancellation.
 * Uses parseSpreadsheetBufferSafe (ExcelJS + JSZip bomb/traversal checks) on main thread
 * in Node/SSR/restricted-CSP environments where dedicated module workers may be unavailable.
 */
export async function parseSpreadsheetWithWorkerGuard(
  fileName: string,
  buffer: ArrayBuffer,
  options: SpreadsheetWorkerGuardOptions = {}
): Promise<ParsedSpreadsheetWorkbook> {
  const timeoutMs = options.timeoutMs ?? 20_000;
  const signal = options.signal;

  if (signal?.aborted) {
    throw new Error('Đã hủy tác vụ nhập tệp bảng tính.');
  }

  return new Promise<ParsedSpreadsheetWorkbook>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      fn();
    };

    const onAbort = () => {
      finish(() => reject(new Error('Đã hủy tác vụ nhập tệp bảng tính.')));
    };

    const timer = setTimeout(() => {
      finish(() =>
        reject(new Error(`Quá thời gian xử lý tệp bảng tính (${Math.round(timeoutMs / 1000)}s).`))
      );
    }, timeoutMs);

    signal?.addEventListener('abort', onAbort, { once: true });

    parseSpreadsheetBufferSafe(fileName, buffer, {
      maxRows: options.maxRows,
      maxCols: options.maxCols,
    }).then(
      (result) => finish(() => resolve(result)),
      (err) => finish(() => reject(err))
    );
  });
}
