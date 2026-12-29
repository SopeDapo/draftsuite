import { PDFDocument, StandardFonts, rgb, degrees, PDFName, PDFNumber } from "pdf-lib";
import { validatePdfInputs, validatePdfPageCount } from "./pdfSafety";
import { validateFields, validateValues, type SignatureField, type SignatureValue } from "./signatures";

export async function inspectSigningPdf(bytes: Uint8Array | ArrayBuffer) {
  validatePdfInputs([bytes.byteLength]);
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  validatePdfPageCount(pdf.getPageCount());
  // Reject nonstandard geometry instead of silently placing signatures incorrectly.
  const pages = pdf.getPages().map(p => {
    const box = p.getCropBox();
    const unit=p.node.get(PDFName.of("UserUnit"));
    if(unit && (!(unit instanceof PDFNumber) || unit.asNumber()!==1)) throw new Error("Unsupported PDF page unit. Export with standard page units first.");
    if (box.x !== 0 || box.y !== 0 || box.width !== p.getWidth() || box.height !== p.getHeight() || ![0,90,180,270].includes(p.getRotation().angle)) throw new Error("Unsupported PDF page geometry. Export this PDF with standard page boxes first.");
    const rotated = p.getRotation().angle % 180 !== 0;
    return { width: rotated ? p.getHeight() : p.getWidth(), height: rotated ? p.getWidth() : p.getHeight() };
  });
  return { pdf, pages };
}

export async function flattenSigningPdf(bytes: Uint8Array | ArrayBuffer, fields: SignatureField[], values: Record<string, SignatureValue>) {
  const { pdf, pages } = await inspectSigningPdf(bytes);
  const recipients = Array.from(new Set(fields.map(f => f.recipientId))).map(id => ({ id }));
  validateFields(fields, recipients, pages, false);
  for (const r of recipients) validateValues(fields, r.id, Object.fromEntries(fields.filter(f => f.recipientId === r.id && values[f.id] !== undefined).map(f => [f.id, values[f.id]])));
  pdf.getForm().flatten();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const signature = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  for (const f of fields) {
    const value = values[f.id];
    if (value === undefined || value === false || value === "") continue;
    const page = pdf.getPage(f.page - 1), angle = page.getRotation().angle;
    // Transform visible top-left coordinates into the unrotated PDF user space.
    const point = (x: number, y: number) => angle === 90 ? { x: y, y: x } : angle === 180 ? { x: page.getWidth()-x, y } : angle === 270 ? { x: page.getWidth()-y, y: page.getHeight()-x } : { x, y: page.getHeight()-y };
    const line = (a: [number,number], b: [number,number]) => page.drawLine({ start: point(...a), end: point(...b), thickness: 1.5, color: rgb(0,0,0) });
    if (typeof value === "object") {
      for (const stroke of value.strokes) for (let i=1;i<stroke.length;i++) line([f.x+stroke[i-1][0]*f.width,f.y+stroke[i-1][1]*f.height],[f.x+stroke[i][0]*f.width,f.y+stroke[i][1]*f.height]);
    } else if (value === true) {
      line([f.x+f.width*.15,f.y+f.height*.5],[f.x+f.width*.4,f.y+f.height*.8]);
      line([f.x+f.width*.4,f.y+f.height*.8],[f.x+f.width*.9,f.y+f.height*.15]);
    } else {
      const font = f.type === "signature" || f.type === "initial" ? signature : regular;
      const size = Math.min(f.height*.7, 24, (f.width-4)/Math.max(font.widthOfTextAtSize(value,1),1));
      page.drawText(value, { ...point(f.x+2,f.y+f.height*.8), size, font, rotate: degrees(angle) });
    }
  }
  return pdf.save();
}
