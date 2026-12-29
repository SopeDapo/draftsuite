export class PdfValidationError extends Error {
  constructor(message: string, public readonly status = 400) { super(message); }
}

export function validatePdfDataUrl(value: unknown, maxBytes: number) {
  if (typeof value !== 'string' || value.length === 0) throw new PdfValidationError('A PDF document is required');
  const match = /^data:application\/pdf;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw new PdfValidationError('PDF must be a valid base64 data URL');
  if (Math.floor((match[1].length * 3) / 4) > maxBytes) throw new PdfValidationError('PDF exceeds the 8 MB limit', 413);
  const bytes = Buffer.from(match[1], 'base64');
  if (bytes.length === 0 || bytes.length > maxBytes) throw new PdfValidationError('PDF exceeds the 8 MB limit', bytes.length > maxBytes ? 413 : 400);
  if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new PdfValidationError('Uploaded content is not a valid PDF');
  return { bytes, byteLength: bytes.length };
}
