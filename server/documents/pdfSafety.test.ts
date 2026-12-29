import test from "node:test";
import assert from "node:assert/strict";
import { PDF_LIMITS, parsePdfPageRanges, validatePdfInputs, validatePdfPageCount } from "../../shared/pdfSafety";

test("PDF selections preserve explicit order and reject ambiguous or out-of-range input", () => {
  assert.deepEqual(parsePdfPageRanges("3, 1-2, 5", 5), [3, 1, 2, 5]);
  for (const input of ["", "1,", "1x", "1-2-3", "0", "6", "3-1", "1,1", "1-3,2", "1,99999999999999999999"]) {
    assert.throws(() => parsePdfPageRanges(input, 5), undefined, input);
  }
});

test("PDF workloads enforce byte, aggregate, file-count and page-count bounds", () => {
  validatePdfInputs([PDF_LIMITS.fileBytes]);
  validatePdfPageCount(500);
  assert.throws(() => validatePdfInputs([]));
  assert.throws(() => validatePdfInputs([0]));
  assert.throws(() => validatePdfInputs([PDF_LIMITS.fileBytes + 1]));
  assert.throws(() => validatePdfInputs(Array(21).fill(1)));
  assert.throws(() => validatePdfInputs(Array(5).fill(PDF_LIMITS.fileBytes)));
  assert.throws(() => validatePdfPageCount(501));
});
