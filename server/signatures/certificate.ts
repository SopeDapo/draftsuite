import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
/** New certificates only. Never rewrites stored completed signing evidence. */
export async function completionCertificate(r:any,sourceHash:string,finalHash:string,recipients:any[],at:Date){
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica);
 let page=pdf.addPage(),y=790;
 const lines=['Electronic signature completion evidence',r.title,`Request: ${r.id}`,`Source SHA-256: ${sourceHash}`,`Final SHA-256: ${finalHash}`,`Completed: ${at.toISOString()}`,...recipients.flatMap(x=>[`${x.name} <${x.email}>`,`Consented: ${new Date(x.consented_at).toISOString()}`,`Signed: ${new Date(x.completed_at).toISOString()}`]),'Electronic signatures; no certificate-based cryptographic signature.'];
 for(const line of lines){
  let part='';
  // Preserve the existing standard-font ASCII fallback; measure actual glyph widths.
  for(const character of String(line).replace(/[^\x20-\x7e]/g,'?')){
   if(part&&font.widthOfTextAtSize(part+character,10)>page.getWidth()-70){draw(part);part='';}
   part+=character;
  }
  draw(part);
 }
 function draw(text:string){if(y<45){page=pdf.addPage();y=790;}page.drawText(text,{x:35,y,size:10,font,color:rgb(21/255,36/255,59/255)});y-=17;}
 return pdf.save();
}
