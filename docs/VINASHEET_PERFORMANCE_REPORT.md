# VinaSheet Performance Report (Measured Synthetic Benchmarks)

All numbers below were **directly measured** in Node.js (`tsx --test tests/vinasheet_production.test.ts`) inside this container on **synthetic** fixtures. Browser frame rate and live Firestore latency were **not** measured here.

| Workload (Synthetic) | Operation | Measured Time | Size / Chunks | Result |
|---|---|---:|---:|---|
| `2,180 × 26` XLSX | Export (`buildXlsxBufferFromPayload`) | `212 ms` | `53,545 bytes` (~52 KB) | PASS |
| `2,180 × 26` XLSX | Import (`parseSpreadsheetBufferSafe`) | `366 ms` | `2,180` rows, `26` cols | PASS |
| `5,000 × 50` sparse-width | Chunk split (`100 rows/chunk`) | `105 ms` | `50` chunks, `693,177 bytes` (~677 KB) | PASS |
| `5,000 × 50` sparse-width | Chunk reassembly (`reassembleChunkedWorkbook`) | `253 ms` | all `50` chunks verified | PASS |

## Key Observations
- Removing the `80 × 14` cap did not cause truncation on `200 × 26` or `2,180 × 26` workbooks.
- Every chunk in the `5,000 × 50` benchmark remained well under the `850 KB` hard ceiling (`firestore.rules` limit) and `380 KB` target.
- `ExcelEditor.tsx` preserves row virtualization (`VIRTUAL_THRESHOLD = 80`) so 5,000-row imports do not mount 250,000 DOM nodes.
- Real-browser scrolling FPS (60fps check) and live Firestore network commit latency remain pending staging browser testing.
