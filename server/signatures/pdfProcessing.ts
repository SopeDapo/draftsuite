import { Worker } from 'node:worker_threads';
import type { SignatureField, SignatureValue } from '../../shared/signatures';
export function processSigningPdf(operation:'inspect',bytes:Uint8Array):Promise<{width:number;height:number}[]>;
export function processSigningPdf(operation:'flatten',bytes:Uint8Array,fields:SignatureField[],values:Record<string,SignatureValue>):Promise<Uint8Array>;
export function processSigningPdf(operation:string,bytes:Uint8Array,fields?:SignatureField[],values?:Record<string,SignatureValue>):Promise<any> {
 return new Promise((resolve,reject)=>{
  const production=process.env.NODE_ENV==='production';
  const workerData={operation,bytes,fields,values,entry:new URL('./pdfWorker.ts',import.meta.url).href,parentURL:import.meta.url};
  const worker=production?new Worker(new URL('./signature-pdf-worker.mjs',import.meta.url),{workerData,resourceLimits:{maxOldGenerationSizeMb:256}}):new Worker("const {workerData}=require('node:worker_threads');import('tsx/esm/api').then(({tsImport})=>tsImport(workerData.entry,workerData.parentURL));",{eval:true,workerData,resourceLimits:{maxOldGenerationSizeMb:256}});
  const timer=setTimeout(()=>{void worker.terminate();reject(new Error('PDF processing exceeded the 60-second limit. Try a smaller PDF.'));},60000);
  const finish=()=>{clearTimeout(timer);void worker.terminate();};
  worker.once('message',message=>{finish();if(message.error)reject(new Error(/encrypt/i.test(message.error)?'Password-protected PDFs are unsupported.':message.error));else resolve(message.result);});
  worker.once('error',()=>{finish();reject(new Error('PDF worker stopped. Try a smaller PDF.'));});
  worker.once('exit',code=>{clearTimeout(timer);if(code!==0)reject(new Error('PDF worker stopped. Try a smaller PDF.'));});
 });
}
