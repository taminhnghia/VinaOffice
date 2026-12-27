import {
  DEFAULT_MAX_SPREADSHEET_CELLS,
  DEFAULT_MAX_SPREADSHEET_COLS,
  DEFAULT_MAX_SPREADSHEET_ROWS,
  parseSpreadsheetBufferSafe,
  SpreadsheetImportError,
  type ParseSpreadsheetOptions,
  type ParsedSpreadsheetWorkbook,
  type SpreadsheetErrorCode,
  type SpreadsheetProgressEvent,
} from '../utils/safeXlsxAdapter';

export interface SpreadsheetWorkerGuardOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  maxRows?: number;
  maxCols?: number;
  maxCells?: number;
  delimiter?: ',' | '\t' | ';' | 'auto';
  preserveEmptyRows?: boolean;
  escapeFormulaInjection?: boolean;
  allowTruncateForPreview?: boolean;
  onProgress?: (event: SpreadsheetProgressEvent) => void;
  /** Force main-thread guarded execution (useful for tests or restricted CSP environments). */
  preferMainThread?: boolean;
}

export interface SpreadsheetParseOutcome extends ParsedSpreadsheetWorkbook {
  executionMode: 'web_worker' | 'main_thread_fallback';
}

function canUseModuleWebWorker(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined' &&
    typeof import.meta !== 'undefined' &&
    Boolean(import.meta.url)
  );
}

/** Scales timeout dynamically by file size so 5,000x50 workbooks don't prematurely time out. */
export function computeAdaptiveSpreadsheetTimeoutMs(byteLength: number, explicitTimeoutMs?: number): number {
  if (explicitTimeoutMs && explicitTimeoutMs > 0) return explicitTimeoutMs;
  const mb = byteLength / (1024 * 1024);
  if (mb >= 8) return 90_000;
  if (mb >= 3) return 60_000;
  if (mb >= 1) return 40_000;
  return 25_000;
}

function isNonRetryableSpreadsheetError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (err instanceof SpreadsheetImportError) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /Đã hủy|Quá thời gian|vượt quá giới hạn|BIFF8|\.xls|an toàn ZIP|ZIP|cắt ngầm|MEMORY_LIMIT|MALFORMED_WORKBOOK|UNSUPPORTED_FILE|FILE_TOO_LARGE/i.test(
    msg
  );
}

/**
 * Guarded spreadsheet parsing entrypoint with progress events, typed error codes,
 * adaptive timeout, and AbortSignal cancellation (terminates Web Worker immediately).
 */
export async function parseSpreadsheetWithWorkerGuard(
  fileName: string,
  buffer: ArrayBuffer,
  options: SpreadsheetWorkerGuardOptions = {}
): Promise<ParsedSpreadsheetWorkbook> {
  const timeoutMs = computeAdaptiveSpreadsheetTimeoutMs(buffer.byteLength, options.timeoutMs);
  const signal = options.signal;

  if (signal?.aborted) {
    throw new SpreadsheetImportError('CANCELLED', 'Đã hủy tác vụ nhập tệp bảng tính.');
  }

  const parseOpts: ParseSpreadsheetOptions = {
    maxRows: options.maxRows ?? DEFAULT_MAX_SPREADSHEET_ROWS,
    maxCols: options.maxCols ?? DEFAULT_MAX_SPREADSHEET_COLS,
    maxCells: options.maxCells ?? DEFAULT_MAX_SPREADSHEET_CELLS,
    delimiter: options.delimiter,
    preserveEmptyRows: options.preserveEmptyRows,
    escapeFormulaInjection: options.escapeFormulaInjection ?? true,
    allowTruncateForPreview: options.allowTruncateForPreview ?? false,
    onProgress: options.onProgress,
  };

  const shouldUseWorker = !options.preferMainThread && canUseModuleWebWorker();
  if (shouldUseWorker) {
    try {
      return await runInDedicatedWorker(fileName, buffer, timeoutMs, signal, parseOpts);
    } catch (workerErr) {
      if (isNonRetryableSpreadsheetError(workerErr, signal)) {
        throw workerErr;
      }
      // Graceful fallback when browser blocks dedicated module workers (e.g., strict CSP).
    }
  }

  return runGuardedOnMainThread(fileName, buffer, timeoutMs, signal, parseOpts);
}

function runInDedicatedWorker(
  fileName: string,
  buffer: ArrayBuffer,
  timeoutMs: number,
  signal: AbortSignal | undefined,
  options: ParseSpreadsheetOptions
): Promise<ParsedSpreadsheetWorkbook> {
  return new Promise<ParsedSpreadsheetWorkbook>((resolve, reject) => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('./spreadsheetWorkerRuntime.ts', import.meta.url), {
        type: 'module',
      });
    } catch (err) {
      reject(err instanceof Error ? err : new Error('WORKER_UNAVAILABLE'));
      return;
    }

    const requestId = `xlsx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let settled = false;

    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      if (worker) {
        worker.terminate();
        worker = null;
      }
    };

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn();
    };

    const onAbort = () => {
      finish(() =>
        reject(new SpreadsheetImportError('CANCELLED', 'Đã hủy tác vụ nhập tệp bảng tính.'))
      );
    };

    const timer = setTimeout(() => {
      finish(() =>
        reject(
          new SpreadsheetImportError(
            'TIMEOUT',
            `Quá thời gian xử lý tệp bảng tính (${Math.round(timeoutMs / 1000)}s).`
          )
        )
      );
    }, timeoutMs);

    signal?.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = (
      event: MessageEvent<{
        requestId?: string;
        type?: 'progress' | 'result' | 'error';
        progress?: SpreadsheetProgressEvent;
        ok?: boolean;
        result?: ParsedSpreadsheetWorkbook;
        error?: string;
        errorCode?: SpreadsheetErrorCode;
        errorDetails?: Record<string, unknown>;
      }>
    ) => {
      const data = event.data;
      if (!data || data.requestId !== requestId) return;

      if (data.type === 'progress' && data.progress) {
        options.onProgress?.(data.progress);
        return;
      }

      if ((data.type === 'result' || data.ok) && data.result) {
        finish(() => resolve(data.result as ParsedSpreadsheetWorkbook));
      } else {
        const message = data.error || 'Không thể đọc tệp bảng tính.';
        if (data.errorCode) {
          finish(() => reject(new SpreadsheetImportError(data.errorCode!, message, data.errorDetails)));
        } else {
          finish(() => reject(new Error(message)));
        }
      }
    };

    worker.onerror = () => {
      finish(() => reject(new Error('WORKER_RUNTIME_ERROR')));
    };

    // Clone once so fallback remains possible if CSP blocks worker script execution; transfer the clone zero-copy.
    const bufferCopy = buffer.slice(0);
    worker.postMessage(
      {
        requestId,
        fileName,
        buffer: bufferCopy,
        maxRows: options.maxRows,
        maxCols: options.maxCols,
        maxCells: options.maxCells,
        delimiter: options.delimiter,
        preserveEmptyRows: options.preserveEmptyRows,
        escapeFormulaInjection: options.escapeFormulaInjection,
        allowTruncateForPreview: options.allowTruncateForPreview,
      },
      [bufferCopy]
    );
  });
}

function runGuardedOnMainThread(
  fileName: string,
  buffer: ArrayBuffer,
  timeoutMs: number,
  signal: AbortSignal | undefined,
  options: ParseSpreadsheetOptions
): Promise<ParsedSpreadsheetWorkbook> {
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
      finish(() =>
        reject(new SpreadsheetImportError('CANCELLED', 'Đã hủy tác vụ nhập tệp bảng tính.'))
      );
    };

    const timer = setTimeout(() => {
      finish(() =>
        reject(
          new SpreadsheetImportError(
            'TIMEOUT',
            `Quá thời gian xử lý tệp bảng tính (${Math.round(timeoutMs / 1000)}s).`
          )
        )
      );
    }, timeoutMs);

    signal?.addEventListener('abort', onAbort, { once: true });

    parseSpreadsheetBufferSafe(fileName, buffer, options).then(
      (result) => finish(() => resolve(result)),
      (err) => finish(() => reject(err))
    );
  });
}
