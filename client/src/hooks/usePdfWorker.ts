import { useEffect, useRef } from "react";
import { PdfWorkerClient } from "@/lib/pdfWorkerClient";

export function usePdfWorker() {
  const client = useRef<PdfWorkerClient | null>(null);
  if (!client.current) client.current = new PdfWorkerClient(() => new Worker(new URL("../workers/pdfWorker.ts", import.meta.url), { type: "module" }));
  useEffect(() => () => client.current?.cancel(), []);
  return { process: client.current.process, cancel: client.current.cancel };
}