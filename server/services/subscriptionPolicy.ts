export const PRICES = { monthly: 10, yearly: 100 } as const;
export type Plan = keyof typeof PRICES;
export function isPlan(value: unknown): value is Plan { return value === 'monthly' || value === 'yearly'; }
export function hasPro(s: any, now = new Date()): boolean {
 return !!s && ['active','cancelled'].includes(s.status) && ['pro_monthly','pro_yearly'].includes(s.tier) && !!s.currentPeriodEnd && new Date(s.currentPeriodEnd) > now;
}
export function renewalEnd(plan: Plan, previousEnd: Date | null, now = new Date()) {
 const start = previousEnd && previousEnd > now ? previousEnd : now;
 const end = new Date(start); const day = end.getUTCDate();
 end.setUTCDate(1); end.setUTCMonth(end.getUTCMonth() + (plan === 'monthly' ? 1 : 12));
 const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth()+1, 0)).getUTCDate();
 end.setUTCDate(Math.min(day,last)); return end;
}
export const USDT_TOKEN = '0x55d398326f99059ff775485246999027b3197955';
const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
export function validateReceipt(chain: string, receipt: any, head: string, hash: string, recipient: string, amount: number, confirmations: number) {
 if (BigInt(chain) !== BigInt(56)) throw new Error('Incorrect blockchain network');
 if (!receipt || receipt.transactionHash?.toLowerCase() !== hash.toLowerCase() || receipt.status !== '0x1' || !receipt.blockNumber) throw new Error('Transaction not successful');
 if (BigInt(head)-BigInt(receipt.blockNumber)+BigInt(1) < BigInt(confirmations)) throw new Error('Transaction needs more confirmations');
 let total=BigInt(0);
 for (const log of receipt.logs || []) {
  if (log.address?.toLowerCase() !== USDT_TOKEN || log.removed || log.topics?.length !== 3 || log.topics[0]?.toLowerCase() !== TRANSFER) continue;
  if (log.topics[2]?.toLowerCase() !== '0x'+recipient.slice(2).toLowerCase().padStart(64,'0')) continue;
  if (!/^0x[0-9a-fA-F]{64}$/.test(log.data)) continue;
  total += BigInt(log.data);
 }
 if (total < BigInt(amount)*BigInt('1000000000000000000')) throw new Error('Incorrect token, recipient or insufficient amount');
 return {chainId:56,token:USDT_TOKEN,recipient,amountUnits:total.toString(),confirmations:(BigInt(head)-BigInt(receipt.blockNumber)+BigInt(1)).toString(),blockHash:receipt.blockHash};
}
export async function verifyUSDT(hash:string,recipient:string,amount:number,notBefore?:Date) {
 const url=process.env.BSC_RPC_URL; if(!url) throw new Error('Blockchain verification is not configured');
 const confirmations=Number(process.env.USDT_MIN_CONFIRMATIONS || 15);
 if(!Number.isSafeInteger(confirmations)||confirmations<15) throw new Error('Invalid confirmation policy');
 async function rpc(method:string,params:unknown[]=[]) {const r=await fetch(url!,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error('Blockchain verification unavailable');const data=await r.json();if(data.error)throw new Error('Blockchain verification unavailable');return data.result;}
 const chain=await rpc('eth_chainId'), receipt=await rpc('eth_getTransactionReceipt',[hash]), head=await rpc('eth_blockNumber');
 const evidence=validateReceipt(chain,receipt,head,hash,recipient,amount,confirmations);
 const block=await rpc('eth_getBlockByNumber',[receipt.blockNumber,false]);
 if(!block || block.hash!==receipt.blockHash) throw new Error('Receipt is not in the canonical chain');
 const paidAt=Number(BigInt(block.timestamp))*1000;
 if(!Number.isFinite(paidAt) || (notBefore && paidAt<notBefore.getTime()-300000))throw new Error('Transaction predates payment request');
 return {...evidence,paidAt:new Date(paidAt).toISOString()};
}
