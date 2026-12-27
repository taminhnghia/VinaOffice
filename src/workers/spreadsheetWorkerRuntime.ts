import {
  parseSpreadsheetBufferSafe,
  SpreadsheetImportError,
  type SpreadsheetProgressEvent,
} from '../utils/safeXlsxAdapter';

interface WorkerParseRequest {
  requestId: string;
  fileName: string;
  buffer: ArrayBuffer;
  maxRows?: number;
  maxCols?: number;
  maxCells?: number;
  delimiter?: ',' | '\t' | ';' | 'auto';
  preserveEmptyRows?: boolean;
  escapeFormulaInjection?: boolean;
  allowTruncateForPreview?: boolean;
}

self.onmessage = async (event: MessageEvent<WorkerParseRequest>) => {
  const {
    requestId,
    fileName,
    buffer,
    maxRows,
    maxCols,
    maxCells,
    delimiter,
    preserveEmptyRows,
    escapeFormulaInjection,
    allowTruncateForPreview,
  } = event.data;

  try {
    const result = await parseSpreadsheetBufferSafe(fileName, buffer, {
      maxRows,
      maxCols,
      maxCells,
      delimiter,
      preserveEmptyRows,
      escapeFormulaInjection,
      allowTruncateForPreview,
      onProgress: (progress: SpreadsheetProgressEvent) => {
        self.postMessage({ requestId, type: 'progress', progress });
      },
    });
    self.postMessage({ requestId, type: 'result', ok: true, result });
  } catch (error) {
    if (error instanceof SpreadsheetImportError) {
      self.postMessage({
        requestId,
        type: 'error',
        ok: false,
        error: error.message,
        errorCode: error.code,
        errorDetails: error.details,
      });
      return;
    }
    const message =
      error instanceof Error
        ? error.message
        : 'Không thể đọc tệp bảng tính trong luồng xử lý nền.';
    self.postMessage({
      requestId,
      type: 'error',
      ok: false,
      error: message,
      errorCode: 'MALFORMED_WORKBOOK',
    });
  }
};
