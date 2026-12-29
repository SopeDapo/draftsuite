import { PDFDocument, rgb, degrees, StandardFonts } from "pdf-lib";
import { validatePdfInputs, validatePdfPageCount, parsePdfPageRanges } from "../../../shared/pdfSafety";

import { flattenSigningPdf, inspectSigningPdf } from "../../../shared/signaturePdf";
import type { SignatureField, SignatureValue } from "../../../shared/signatures";

export type PdfWorkerOperation =
  | { type: "sign-inspect"; file: ArrayBuffer }
  | { type: "electronic-sign"; file: ArrayBuffer; fields: SignatureField[]; values: Record<string, SignatureValue> }
  | { type: "merge"; files: ArrayBuffer[] }
  | { type: "extract"; file: ArrayBuffer; pages?: number[]; ranges?: string }
  | { type: "watermark"; file: ArrayBuffer; text: string; options?: WatermarkOptions }
  | { type: "sign"; file: ArrayBuffer; signaturePng: string; positions: Array<{ x: number; y: number }> };

export interface WatermarkOptions {
  opacity?: number;
  fontSize?: number;
  rotation?: number;
  color?: { r: number; g: number; b: number };
}

interface WorkerRequest {
  id: string;
  operation: PdfWorkerOperation;
}

export interface WorkerResponse {
  id: string;
  success: boolean;
  result?: Uint8Array;
  error?: string;
}

export async function runOperation(operation: PdfWorkerOperation): Promise<Uint8Array> {
  validatePdfInputs(operation.type === "merge" ? operation.files.map(file => file.byteLength) : [operation.file.byteLength]);
  switch (operation.type) {
    case "sign-inspect": return new TextEncoder().encode(JSON.stringify((await inspectSigningPdf(operation.file)).pages));
    case "electronic-sign": return flattenSigningPdf(operation.file, operation.fields, operation.values);
    case "merge": {
      const mergedPdf = await PDFDocument.create();
      let totalPages = 0;
      for (const buffer of operation.files) {
        const pdf = await PDFDocument.load(buffer);
        totalPages += pdf.getPageCount(); validatePdfPageCount(totalPages);
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      }
      return mergedPdf.save();
    }

    case "extract": {
      const sourcePdf = await PDFDocument.load(operation.file);
      validatePdfPageCount(sourcePdf.getPageCount());
      const selectedPages = operation.ranges !== undefined ? parsePdfPageRanges(operation.ranges, sourcePdf.getPageCount()) : operation.pages || [];
      if (!selectedPages.length || new Set(selectedPages).size !== selectedPages.length || selectedPages.some(page => !Number.isInteger(page) || page < 1 || page > sourcePdf.getPageCount())) throw new Error("Select unique page numbers within the PDF range.");
      const newPdf = await PDFDocument.create();
      const copiedPages = await newPdf.copyPages(
        sourcePdf,
        selectedPages.map((p) => p - 1)
      );
      copiedPages.forEach((page) => newPdf.addPage(page));
      return newPdf.save();
    }

    case "watermark": {
      const { file, text, options = {} } = operation;
      if (!text.trim() || text.length > 30 || /[^\x20-\x7e]/.test(text)) throw new Error("Enter 1–30 basic Latin letters, numbers or punctuation for the watermark.");
      const pdfDoc = await PDFDocument.load(file);
      validatePdfPageCount(pdfDoc.getPageCount());
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const pages = pdfDoc.getPages();

      const {
        opacity = 0.18,
        fontSize = 48,
        rotation = -45,
        color = { r: 0.65, g: 0.65, b: 0.65 },
      } = options;

      for (const page of pages) {
        const { width, height } = page.getSize();
        const angle = rotation * Math.PI / 180;
        const unitWidth = font.widthOfTextAtSize(text, 1);
        const size = Math.min(fontSize, width * 0.8 / (Math.abs(Math.cos(angle)) * unitWidth + Math.abs(Math.sin(angle))), height * 0.8 / (Math.abs(Math.sin(angle)) * unitWidth + Math.abs(Math.cos(angle))));
        const textWidth = font.widthOfTextAtSize(text, size);

        page.drawText(text, {
          x: width / 2 - (Math.cos(angle) * textWidth - Math.sin(angle) * size) / 2,
          y: height / 2 - (Math.sin(angle) * textWidth + Math.cos(angle) * size) / 2,
          size,
          font,
          color: rgb(color.r, color.g, color.b),
          rotate: degrees(rotation),
          opacity,
        });
      }

      return pdfDoc.save();
    }

    case "sign": {
      const { file, signaturePng, positions } = operation;
      const pdfDoc = await PDFDocument.load(file);
      validatePdfPageCount(pdfDoc.getPageCount());
      const signatureImage = await pdfDoc.embedPng(signaturePng);
      const page = pdfDoc.getPage(0);
      const pageHeight = page.getHeight();

      positions.forEach((pos) => {
        page.drawImage(signatureImage, {
          x: pos.x,
          y: pageHeight - pos.y - 50,
          width: 150,
          height: 50,
        });
      });

      return pdfDoc.save();
    }
  }
}

if (typeof self !== "undefined") self.addEventListener("message", async (event: MessageEvent<WorkerRequest>) => {
  const { id, operation } = event.data;
  try {
    const result = await runOperation(operation);
    const response: WorkerResponse = { id, success: true, result };
    (self as any).postMessage(response, [result.buffer as ArrayBuffer]);
  } catch (error) {
    const raw = error instanceof Error ? error.message : "PDF processing failed";
    const message = /encrypt/i.test(raw) ? "This PDF is password protected and cannot currently be processed." : /parse|invalid pdf|no pdf header|Failed to parse/i.test(raw) ? "This PDF appears damaged or unsupported." : raw;
    const response: WorkerResponse = { id, success: false, error: message };
    self.postMessage(response);
  }
});
