import { parentPort, workerData } from 'node:worker_threads';
import { inspectSigningPdf, flattenSigningPdf } from '../../shared/signaturePdf';
void (async () => { try {
 const result=workerData.operation==='inspect'?(await inspectSigningPdf(workerData.bytes)).pages:await flattenSigningPdf(workerData.bytes,workerData.fields,workerData.values);
 parentPort!.postMessage({result});
} catch(e) { parentPort!.postMessage({error:e instanceof Error?e.message:'Unsupported PDF'}); } })();
