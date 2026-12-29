import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PDFDocument, degrees, PDFName, PDFNumber } from 'pdf-lib';
import { signatureFieldSchema, submissionSchema, validateValues, validateFields, type SignatureField } from '../../shared/signatures';
import { inspectSigningPdf, flattenSigningPdf } from '../../shared/signaturePdf';
import { runOperation } from '../../client/src/workers/pdfWorker';
import { processSigningPdf } from './pdfProcessing';
import { pdfToolHtml } from '../pdfToolSeo';
const recipient=crypto.randomUUID(),other=crypto.randomUUID();
const field=(type:SignatureField['type']='signature',page=1):SignatureField=>({id:crypto.randomUUID(),recipientId:recipient,type,page,x:30,y:40,width:150,height:40,required:true});
test('strict values reject replacement PDFs, missing consent and cross-recipient/request fields',()=>{
 const f=field();assert.throws(()=>submissionSchema.parse({consent:true,values:{},signedDocumentData:'forged'}));
 assert.throws(()=>submissionSchema.parse({consent:false,values:{[f.id]:'Alice'}}));
 assert.throws(()=>validateValues([f],other,{[f.id]:'Alice'}));assert.throws(()=>validateValues([f],recipient,{[crypto.randomUUID()]:'Alice'}));
 assert.throws(()=>validateValues([f],recipient,{}));assert.throws(()=>validateValues([f],recipient,{[f.id]:true}));
 assert.throws(()=>validateValues([f],recipient,{[f.id]:{strokes:[[[0,0],[2,1]]]}}));
 assert.doesNotThrow(()=>validateValues([f],recipient,{[f.id]:{strokes:[[[0,0],[1,1]]]}}));
});
test('all field types and deterministic dates validate',()=>{
 for(const type of ['signature','initial','text','date','checkbox'] as const){
  const f=field(type),v=type==='checkbox'?true:type==='date'?'2026-09-05':'Alice';
  assert.doesNotThrow(()=>validateValues([f],recipient,{[f.id]:v}));
 }
 const d=field('date');for(const value of ['2026-02-30','09/05/26','invalid'])assert.throws(()=>validateValues([d],recipient,{[d.id]:value}));
 const c=field('checkbox');assert.throws(()=>validateValues([c],recipient,{[c.id]:false}));
 const t=field('text');assert.throws(()=>validateValues([t],recipient,{[t.id]:'a'.repeat(501)}));
});
test('page bounds, duplicate IDs, assignment and invalid coordinates fail closed',()=>{
 const f=field();assert.throws(()=>validateFields([f,f],[{id:recipient}],[{width:612,height:792}]));
 assert.throws(()=>validateFields([{...f,page:2}],[{id:recipient}],[{width:612,height:792}]));
 assert.throws(()=>validateFields([{...f,x:600}],[{id:recipient}],[{width:612,height:792}]));
 assert.throws(()=>validateFields([f],[{id:other}],[{width:612,height:792}]));
 assert.throws(()=>signatureFieldSchema.parse({...f,x:NaN}));assert.throws(()=>signatureFieldSchema.parse({...f,width:Infinity}));
});
test('mixed page dimensions, rotations and flattened output preserve pages',async()=>{
 const pdf=await PDFDocument.create();
 pdf.addPage([612,792]);pdf.addPage([842,595]);pdf.addPage([300,450]).setRotation(degrees(90));pdf.addPage([300,450]).setRotation(degrees(180));pdf.addPage([300,450]).setRotation(degrees(270));
 const bytes=await pdf.save(),fields=Array.from({length:5},(_,i)=>field(i===4?'checkbox':'text',i+1));
 const values=Object.fromEntries(fields.map((f,i)=>[f.id,i===4?true:'Page '+(i+1)]));
 const info=await inspectSigningPdf(bytes);assert.deepEqual(info.pages,[{width:612,height:792},{width:842,height:595},{width:450,height:300},{width:300,height:450},{width:450,height:300}]);
 const final=await flattenSigningPdf(bytes,fields,values),output=await PDFDocument.load(final);
 assert.equal(output.getPageCount(),5);assert.equal(output.getForm().getFields().length,0);
 assert.deepEqual((await inspectSigningPdf(final)).pages,info.pages);
 assert.notDeepEqual(final,bytes);
 const throughWorker=await runOperation({type:'electronic-sign',file:bytes.buffer as ArrayBuffer,fields,values});
 assert.equal((await PDFDocument.load(throughWorker)).getPageCount(),5);
});
test('malformed, oversized and unsupported page units are rejected',async()=>{
 await assert.rejects(inspectSigningPdf(new TextEncoder().encode('broken')));
 await assert.rejects(inspectSigningPdf(new Uint8Array(25*1024*1024+1)));
 const p=await PDFDocument.create();p.addPage().node.set(PDFName.of('UserUnit'),PDFNumber.of(2));
 await assert.rejects(inspectSigningPdf(await p.save()),/page unit/);
});
test('server PDF parsing and flattening run in a bounded isolated worker',async()=>{
 const p=await PDFDocument.create();p.addPage([612,792]);const bytes=await p.save();
 assert.deepEqual(await processSigningPdf('inspect',bytes),[{width:612,height:792}]);
 const f=field();assert.equal((await PDFDocument.load(await processSigningPdf('flatten',bytes,[f],{[f.id]:'Alice'}))).getPageCount(),1);
 await assert.rejects(processSigningPdf('inspect',new TextEncoder().encode('broken')));
});
test('public sign route is indexable and self sign has no document network path',()=>{
 const app=readFileSync('client/src/App.tsx','utf8');assert.match(app,/path="\/pdf\/sign"/);assert.doesNotMatch(app,/path="\/sign\/:token"/);
 const page=readFileSync('client/src/pages/pdf-tools/SelfSign.tsx','utf8');assert.doesNotMatch(page,/fetch\(|localStorage|sessionStorage/);assert.match(page,/revokeObjectURL/);assert.match(page,/cancel\(\)/);
 const html=pdfToolHtml('<html><head></head></html>','/pdf/sign');assert.match(html,/index,follow/);assert.match(html,/https:\/\/clientdocs.app\/pdf\/sign/);
});
