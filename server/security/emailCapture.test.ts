import test from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import { PDFDocument } from 'pdf-lib';
const captured:any[]=[];
(nodemailer as any).createTransport=()=>({sendMail:async(message:any)=>{captured.push(message);return {messageId:'offline'};}});
process.env.NODE_TEST_CONTEXT='offline-email-test';process.env.FRONTEND_URL='https://clientdocs.app';process.env.EMAIL_FROM='ClientDocs <noreply@clientdocs.app>';
const mail=await import('../services/emailService');
test('confirmed payment email uses committed dates and verified amount without exposing reference',async()=>{
 await mail.sendPaymentConfirmationEmail('fixture@example.test','A & B','Pro monthly','10.5 USDT','PRIVATE-PAYMENT-REFERENCE',{activationDate:'2026-12-01T12:00:00Z',paidThrough:'2027-01-01T12:00:00Z'});
 const m=captured.at(-1);assert.match(m.text,/10.5 USDT/);assert.match(m.text,/2027-01-01T12:00:00.000Z/);assert.match(m.text,/independently verified/);assert.doesNotMatch(m.text,/PRIVATE-PAYMENT-REFERENCE|&amp;/);assert.equal(m.replyTo,'support@clientdocs.app');
 await mail.sendPaymentConfirmationEmail('fixture@example.test','A & B','Pro monthly','10 USD','private');
 assert.doesNotMatch(captured.at(-1).subject,/activated/);
});
test('document attachments retain valid PDF bytes and request text uses real newlines',async()=>{
 const pdf=await PDFDocument.create();pdf.addPage();const bytes=await pdf.save(),base64=Buffer.from(bytes).toString('base64');
 await mail.sendDocumentEmail('fixture@example.test','A & B','invoice','Review this file','data:application/pdf;base64,'+base64,'Example Business');
 const attachment=captured.at(-1).attachments[0];assert.equal((await PDFDocument.load(Buffer.from(attachment.content,'base64'))).getPageCount(),1);assert.equal(attachment.filename,'A & B.pdf');
 await mail.sendDocumentRequestEmail('fixture@example.test','Business','Request',['First','Second'],'https://clientdocs.app/request/SYNTHETIC',false);
 assert.match(captured.at(-1).text,/- First\n- Second/);assert.doesNotMatch(captured.at(-1).text,/\\n/);
});
test('recipient/header and noncanonical action links reject before send',async()=>{
 const before=captured.length;
 await assert.rejects(mail.sendWelcomeEmail('fixture@example.test\r\nBcc: bad@example.test','Name'));
 await assert.rejects(mail.sendDocumentRequestEmail('fixture@example.test','Injected\r\nSubject: forged','Title',[],'https://clientdocs.app/request/SYNTHETIC',false));
 await assert.rejects(mail.sendPasswordResetEmail('fixture@example.test','https://other.example/reset'));
 assert.equal(captured.length,before);
});
