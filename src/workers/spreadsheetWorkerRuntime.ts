import { parseSpreadsheetBufferSafe } from '../utils/safeXlsxAdapter';

interface WorkerParseRequest {
  requestId: string;
  fileName: string;
  buffer: ArrayBuffer;
  maxRows?: number;
  maxCols?: number;
}

self.onmessage = async (event: MessageEvent<WorkerParseRequest>) => {
  const { requestId, fileName, buffer, maxRows, maxCols } = event.data;
  try {
    const result = await parseSpreadsheetBufferSafe(fileName, buffer, {
      maxRows,
      maxCols,
    });
    self.postMessage({ requestId, ok: true, result });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Không thể đọc tệp bảng tính trong luồng xử lý nền.';
    self.postMessage({ requestId, ok: false, error: message });
  }
};
