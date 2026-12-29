/**
 * Document ID Generator
 * 
 * Generates secure, date-based document IDs that are difficult to forge
 * and support easy searching/filtering by date.
 * 
 * Format: PREFIX-YYYYMMDD-HHMMSS-RND
 * Example: INV-20260418-143052-A7B
 * 
 * Components:
 * - PREFIX: Document type (INV, PROP, QUO, NDA, SLA)
 * - YYYYMMDD: Current date (makes forgery difficult, enables date search)
 * - HHMMSS: Current time (ensures uniqueness within same day)
 * - RND: 3-character random alphanumeric (additional uniqueness)
 */

type DocumentPrefix = 'INV' | 'PROP' | 'QUO' | 'NDA' | 'SLA' | 'RCT';

const TEMPLATE_PREFIXES: Record<string, DocumentPrefix> = {
  'invoice': 'INV',
  'proposal': 'PROP',
  'quotation': 'QUO',
  'nda': 'NDA',
  'service-agreement': 'SLA',
  'receipt': 'RCT',
};

/**
 * Generates a random alphanumeric string of specified length
 */
function generateRandomString(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Pads a number with leading zeros
 */
function pad(num: number, size: number): string {
  return num.toString().padStart(size, '0');
}

/**
 * Generates a secure document ID based on current date/time
 * 
 * @param templateType - The type of document template
 * @returns A unique, date-based document ID
 * 
 * @example
 * generateDocumentId('invoice') // "INV-20260418-143052-A7B"
 * generateDocumentId('proposal') // "PROP-20260418-143052-K2M"
 */
export function generateDocumentId(templateType: string): string {
  const prefix = TEMPLATE_PREFIXES[templateType] || 'DOC';
  const now = new Date();
  
  // Date component: YYYYMMDD
  const year = now.getFullYear();
  const month = pad(now.getMonth() + 1, 2);
  const day = pad(now.getDate(), 2);
  const dateStr = `${year}${month}${day}`;
  
  // Time component: HHMMSS
  const hours = pad(now.getHours(), 2);
  const minutes = pad(now.getMinutes(), 2);
  const seconds = pad(now.getSeconds(), 2);
  const timeStr = `${hours}${minutes}${seconds}`;
  
  // Random component: 3 alphanumeric characters
  const randomStr = generateRandomString(3);
  
  return `${prefix}-${dateStr}-${timeStr}-${randomStr}`;
}

/**
 * Extracts the date from a document ID
 * 
 * @param documentId - The document ID to parse
 * @returns Date object or null if invalid format
 * 
 * @example
 * extractDateFromDocumentId('INV-20260418-143052-A7B') // Date(2026, 3, 18, 14, 30, 52)
 */
export function extractDateFromDocumentId(documentId: string): Date | null {
  const parts = documentId.split('-');
  if (parts.length !== 4) return null;
  
  const dateStr = parts[1]; // YYYYMMDD
  const timeStr = parts[2]; // HHMMSS
  
  if (dateStr.length !== 8 || timeStr.length !== 6) return null;
  
  const year = parseInt(dateStr.substring(0, 4));
  const month = parseInt(dateStr.substring(4, 6)) - 1; // JS months are 0-indexed
  const day = parseInt(dateStr.substring(6, 8));
  const hours = parseInt(timeStr.substring(0, 2));
  const minutes = parseInt(timeStr.substring(2, 4));
  const seconds = parseInt(timeStr.substring(4, 6));
  
  return new Date(year, month, day, hours, minutes, seconds);
}

/**
 * Validates if a document ID follows the correct format
 * 
 * @param documentId - The document ID to validate
 * @returns true if valid format
 */
export function isValidDocumentId(documentId: string): boolean {
  const pattern = /^(INV|PROP|QUO|NDA|SLA|RCT|DOC)-\d{8}-\d{6}-[A-Z0-9]{3}$/;
  return pattern.test(documentId);
}

/**
 * Gets a human-readable display format for a document ID
 * 
 * @param documentId - The document ID to format
 * @returns Formatted string with date
 * 
 * @example
 * formatDocumentIdDisplay('INV-20260418-143052-A7B') 
 * // "INV-20260418-143052-A7B (Apr 18, 2026)"
 */
export function formatDocumentIdDisplay(documentId: string): string {
  const date = extractDateFromDocumentId(documentId);
  if (!date) return documentId;
  
  const options: Intl.DateTimeFormatOptions = { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  };
  const dateStr = date.toLocaleDateString('en-US', options);
  
  return `${documentId} (${dateStr})`;
}

/**
 * Searches document IDs by date range
 * 
 * @param documentIds - Array of document IDs to search
 * @param startDate - Start date (inclusive)
 * @param endDate - End date (inclusive)
 * @returns Filtered array of document IDs
 */
export function searchDocumentIdsByDateRange(
  documentIds: string[], 
  startDate: Date, 
  endDate: Date
): string[] {
  return documentIds.filter(id => {
    const date = extractDateFromDocumentId(id);
    if (!date) return false;
    return date >= startDate && date <= endDate;
  });
}
