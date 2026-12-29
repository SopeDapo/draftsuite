export async function signatureApi(url:string,method='GET',body?:unknown) {
 const r=await fetch(url,{method,credentials:'include',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
 const data=await r.json().catch(()=>({}));if(!r.ok)throw Error(data.error||'Signature operation failed');return data;
}
