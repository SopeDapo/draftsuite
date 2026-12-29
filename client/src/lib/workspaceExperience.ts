export function outstandingAmounts(totals:Record<string,number>,defaultCurrency:string){
 const entries=Object.entries(totals);
 return (entries.length?entries:[[defaultCurrency,0] as [string,number]]).map(([currency,minor])=>{
  try{return {currency,label:new Intl.NumberFormat(undefined,{style:'currency',currency}).format(minor/100)};}
  catch{return {currency,label:`${currency} ${(minor/100).toFixed(2)}`};}
 });
}
const events:Record<string,string>={
 'client.created':'Client added','client.updated':'Client details updated','request.created':'Document request created','request.email_sent':'Document request sent','request.sent':'Document request sent','request.reminder_sent':'Document reminder sent','request.completed':'Document request completed','request.cancelled':'Document request cancelled','request.item_submitted':'Requested information submitted','request.file_uploaded':'Requested file received','invoice.created':'Invoice created','invoice.paid':'Invoice payment recorded','receipt.created':'Receipt generated','quotation.created':'Quotation created','quotation.converted':'Quotation converted to invoice','signature.created':'Signature request created','signature.completed':'Signing completed','signature.delivered':'Signature invitation sent','file.deleted':'File removed',
};
export const activityLabel=(event:string)=>events[event]||'Workspace activity recorded';
