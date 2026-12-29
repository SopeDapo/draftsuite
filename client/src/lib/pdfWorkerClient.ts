import { PDF_LIMITS, validatePdfInputs } from "../../../shared/pdfSafety";
import type { PdfWorkerOperation, WorkerResponse } from "../workers/pdfWorker";

/** Each hook owns its worker. Termination bounds work even when parsing cannot cooperate. */
export class PdfWorkerClient {
  private worker: Worker | null = null;
  private pending: { reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> } | null = null;
  constructor(private readonly createWorker: () => Worker, private readonly timeoutMs = PDF_LIMITS.timeoutMs) {}

  cancel = (message = "Processing cancelled. You can retry.") => {
    const pending = this.pending;
    this.pending = null;
    this.worker?.terminate();
    this.worker = null;
    if (pending) { clearTimeout(pending.timer); pending.reject(new Error(message)); }
  };

  process = (operation: PdfWorkerOperation): Promise<Uint8Array> => {
    if (this.pending) return Promise.reject(new Error("Wait for the current PDF operation or cancel it first."));
    try { validatePdfInputs(operation.type === "merge" ? operation.files.map(file => file.byteLength) : [operation.file.byteLength]); }
    catch (error) { return Promise.reject(error); }
    return new Promise((resolve, reject) => {
      try {
        const worker = this.worker = this.createWorker();
        const id = crypto.randomUUID();
        const timer = setTimeout(() => this.cancel("Processing exceeded the 60-second browser limit. Try fewer pages or a smaller PDF."), this.timeoutMs);
        this.pending = { reject, timer };
        worker.onerror = event => { event.preventDefault(); this.cancel("The PDF worker stopped. Please retry or select a smaller PDF."); };
        worker.onmessageerror = () => this.cancel("The PDF result could not be read. Please retry.");
        worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
          if (event.data.id !== id || this.worker !== worker) return;
          clearTimeout(timer); this.pending = null; worker.terminate(); this.worker = null;
          if (event.data.success && event.data.result) resolve(event.data.result);
          else reject(new Error(event.data.error || "The PDF appears damaged or unsupported."));
        };
        worker.postMessage({ id, operation });
      } catch {
        this.cancel("The PDF worker could not start. Please retry.");
        reject(new Error("The PDF worker could not start. Please retry."));
      }
    });
  };
}
