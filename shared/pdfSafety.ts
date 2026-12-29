export const PDF_LIMITS = { fileBytes: 25 * 1024 * 1024, totalBytes: 100 * 1024 * 1024, files: 20, pages: 500, timeoutMs: 60_000 } as const;

export function validatePdfInputs(sizes: readonly number[]) {
  if (!sizes.length) throw new Error("Select a PDF first.");
  if (sizes.length > PDF_LIMITS.files) throw new Error("Select at most 20 PDFs per operation.");
  if (sizes.some(size => !Number.isSafeInteger(size) || size <= 0 || size > PDF_LIMITS.fileBytes)) throw new Error("Each PDF must be nonempty and no larger than 25 MiB.");
  if (sizes.reduce((sum, size) => sum + size, 0) > PDF_LIMITS.totalBytes) throw new Error("The combined PDFs exceed the 100 MiB browser processing limit.");
}

export function validatePdfPageCount(count: number) {
  if (!Number.isSafeInteger(count) || count < 1 || count > PDF_LIMITS.pages) throw new Error("This operation supports between 1 and 500 pages.");
}

/** Preserve explicit selection order; reject mistakes instead of silently dropping pages. */
export function parsePdfPageRanges(input: string, maxPages: number): number[] {
  validatePdfPageCount(maxPages);
  if (!input.trim() || input.length > 4000) throw new Error("Enter page numbers or ranges, such as 1-3, 5, 8-10.");
  const pages = new Set<number>();
  for (const part of input.split(",")) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(part);
    if (!match) throw new Error("Invalid page selection. Use numbers or ranges, such as 1-3, 5.");
    const start = Number(match[1]), end = Number(match[2] ?? match[1]);
    if (start < 1 || end > maxPages || start > end || !Number.isSafeInteger(end)) throw new Error(`Choose pages between 1 and ${maxPages}, with ranges in ascending order.`);
    for (let page = start; page <= end; page++) {
      if (pages.has(page)) throw new Error(`Page ${page} is selected more than once.`);
      pages.add(page);
    }
  }
  return Array.from(pages);
}
