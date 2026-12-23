import {
  parseSpreadsheetBufferSafe,
  type ParsedSpreadsheetWorkbook,
} from '../utils/safeXlsxAdapter';

export interface SpreadsheetWorkerGuardOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  maxRows?: number;
  maxCols?: number;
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

/**
 * Guarded spreadsheet parsing entrypoint with timeout and AbortSignal cancellation.
 * Uses a dedicated module Web Worker in supported browsers (keeping the UI responsive on
 * large .xlsx files) and falls back cleanly to parseSpreadsheetBufferSafe on Node/SSR or
 * restricted-CSP environments.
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

  const shouldUseWorker = !options.preferMainThread && canUseModuleWebWorker();
  if (shouldUseWorker) {
    try {
      return await runInDedicatedWorker(fileName, buffer, timeoutMs, signal, options);
    } catch (workerErr) {
      const msg = workerErr instanceof Error ? workerErr.message : String(workerErr);
      // Do not retry user-initiated cancellations, timeouts, or explicit validation failures.
      if (
        signal?.aborted ||
        /Đã hủy|Quá thời gian|vượt quá giới hạn|BIFF8|\.xls|an toàn ZIP|ZIP/i.test(msg)
      ) {
        throw workerErr;
      }
      // Graceful fallback when browser blocks dedicated module workers (e.g., strict CSP).
    }
  }

  return runGuardedOnMainThread(fileName, buffer, timeoutMs, signal, options);
}

function runInDedicatedWorker(
  fileName: string,
  buffer: ArrayBuffer,
  timeoutMs: number,
  signal: AbortSignal | undefined,
  options: SpreadsheetWorkerGuardOptions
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
      finish(() => reject(new Error('Đã hủy tác vụ nhập tệp bảng tính.')));
    };

    const timer = setTimeout(() => {
      finish(() =>
        reject(new Error(`Quá thời gian xử lý tệp bảng tính (${Math.round(timeoutMs / 1000)}s).`))
      );
    }, timeoutMs);

    signal?.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = (
      event: MessageEvent<{ requestId?: string; ok?: boolean; result?: ParsedSpreadsheetWorkbook; error?: string }>
    ) => {
      const data = event.data;
      if (!data || data.requestId !== requestId) return;
      if (data.ok && data.result) {
        finish(() => resolve(data.result as ParsedSpreadsheetWorkbook));
      } else {
        finish(() => reject(new Error(data.error || 'Không thể đọc tệp bảng tính.')));
      }
    };

    worker.onerror = () => {
      finish(() => reject(new Error('WORKER_RUNTIME_ERROR')));
    };

    const bufferCopy = buffer.slice(0);
    worker.postMessage(
      {
        requestId,
        fileName,
        buffer: bufferCopy,
        maxRows: options.maxRows,
        maxCols: options.maxCols,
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
  options: SpreadsheetWorkerGuardOptions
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
