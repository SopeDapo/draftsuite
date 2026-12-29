import { PDFDocument, rgb, StandardFonts, degrees } from "pdf-lib";

/**
 * Merge multiple PDF files into one
 */
export async function mergePDFs(files: File[]): Promise<Blob> {
  try {
    const mergedPdf = await PDFDocument.create();

    for (const file of files) {
      const fileBuffer = await file.arrayBuffer();
      const pdf = await PDFDocument.load(fileBuffer);
      const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
      copiedPages.forEach((page) => mergedPdf.addPage(page));
    }

    const pdfBytes = await mergedPdf.save();
    return new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
  } catch (error) {
    console.error("Error merging PDFs:", error);
    throw new Error("Failed to merge PDFs");
  }
}

/**
 * Split a PDF into individual pages
 */
export async function splitPDF(file: File): Promise<Blob[]> {
  try {
    const fileBuffer = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(fileBuffer);
    const pageCount = pdfDoc.getPageCount();
    const splitPdfs: Blob[] = [];

    for (let i = 0; i < pageCount; i++) {
      const newPdf = await PDFDocument.create();
      const [copiedPage] = await newPdf.copyPages(pdfDoc, [i]);
      newPdf.addPage(copiedPage);
      
      const pdfBytes = await newPdf.save();
      const blob = new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
      splitPdfs.push(blob);
    }

    return splitPdfs;
  } catch (error) {
    console.error("Error splitting PDF:", error);
    throw new Error("Failed to split PDF");
  }
}

/**
 * Extract specific pages from a PDF
 */
export async function extractPages(
  file: File,
  pageNumbers: number[]
): Promise<Blob> {
  try {
    const fileBuffer = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(fileBuffer);
    const newPdf = await PDFDocument.create();

    // Sort and validate page numbers
    const validPages = pageNumbers
      .filter((num) => num > 0 && num <= pdfDoc.getPageCount())
      .sort((a, b) => a - b);

    if (validPages.length === 0) {
      throw new Error("No valid page numbers provided");
    }

    // Copy pages (convert to 0-indexed)
    const copiedPages = await newPdf.copyPages(
      pdfDoc,
      validPages.map((num) => num - 1)
    );
    copiedPages.forEach((page) => newPdf.addPage(page));

    const pdfBytes = await newPdf.save();
    return new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
  } catch (error) {
    console.error("Error extracting pages:", error);
    throw new Error("Failed to extract pages");
  }
}

/**
 * Add text watermark to PDF
 */
export async function addTextWatermark(
  file: File,
  watermarkText: string,
  options: {
    opacity?: number;
    fontSize?: number;
    rotation?: number;
    color?: { r: number; g: number; b: number };
  } = {}
): Promise<Blob> {
  try {
    const {
      opacity = 0.3,
      fontSize = 48,
      rotation = -45,
      color = { r: 0.5, g: 0.5, b: 0.5 },
    } = options;

    const fileBuffer = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(fileBuffer);
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const pages = pdfDoc.getPages();

    pages.forEach((page) => {
      const { width, height } = page.getSize();
      const textWidth = font.widthOfTextAtSize(watermarkText, fontSize);
      const textHeight = fontSize;

      // Center the watermark
      const x = (width - textWidth) / 2;
      const y = (height - textHeight) / 2;

      page.drawText(watermarkText, {
        x,
        y,
        size: fontSize,
        font,
        color: rgb(color.r, color.g, color.b),
        opacity,
        rotate: degrees(rotation),
      });
    });

    const pdfBytes = await pdfDoc.save();
    return new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
  } catch (error) {
    console.error("Error adding watermark:", error);
    throw new Error("Failed to add watermark");
  }
}

/**
 * Add image watermark to PDF
 */
export async function addImageWatermark(
  file: File,
  imageFile: File,
  options: {
    opacity?: number;
    scale?: number;
    position?: "center" | "top-right" | "top-left" | "bottom-right" | "bottom-left";
  } = {}
): Promise<Blob> {
  try {
    const { opacity = 0.3, scale = 0.3, position = "center" } = options;

    const fileBuffer = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(fileBuffer);

    // Load image
    const imageBuffer = await imageFile.arrayBuffer();
    const imageBytes = new Uint8Array(imageBuffer);
    
    let image;
    if (imageFile.type === "image/png") {
      image = await pdfDoc.embedPng(imageBytes);
    } else if (imageFile.type === "image/jpeg" || imageFile.type === "image/jpg") {
      image = await pdfDoc.embedJpg(imageBytes);
    } else {
      throw new Error("Unsupported image format. Use PNG or JPG.");
    }

    const pages = pdfDoc.getPages();
    const imageDims = image.scale(scale);

    pages.forEach((page) => {
      const { width, height } = page.getSize();

      let x, y;
      switch (position) {
        case "top-right":
          x = width - imageDims.width - 20;
          y = height - imageDims.height - 20;
          break;
        case "top-left":
          x = 20;
          y = height - imageDims.height - 20;
          break;
        case "bottom-right":
          x = width - imageDims.width - 20;
          y = 20;
          break;
        case "bottom-left":
          x = 20;
          y = 20;
          break;
        case "center":
        default:
          x = (width - imageDims.width) / 2;
          y = (height - imageDims.height) / 2;
      }

      page.drawImage(image, {
        x,
        y,
        width: imageDims.width,
        height: imageDims.height,
        opacity,
      });
    });

    const pdfBytes = await pdfDoc.save();
    return new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
  } catch (error) {
    console.error("Error adding image watermark:", error);
    throw new Error("Failed to add image watermark");
  }
}

/**
 * Parse a page range string like "1-3, 5, 7-9" into a sorted array of 1-indexed page numbers.
 */
export { parsePdfPageRanges as parsePageRanges } from "../../../shared/pdfSafety";

/**
 * Get PDF page count
 */
export async function getPDFPageCount(file: File): Promise<number> {
  try {
    const fileBuffer = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(fileBuffer);
    return pdfDoc.getPageCount();
  } catch (error) {
    console.error("Error getting page count:", error);
    throw new Error("Failed to get page count");
  }
}
