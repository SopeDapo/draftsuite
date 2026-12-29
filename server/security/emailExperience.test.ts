import test from 'node:test';
import assert from 'node:assert/strict';
import { applicationEmailUrl, emailHeader, renderTransactionalEmail } from '../services/emailRenderer';
import { outstandingAmounts, activityLabel } from '../../client/src/lib/workspaceExperience';
import { loadPaymentStatus } from '../../client/src/lib/paymentStatus';
test('email rendering separates HTML escaping from headers and plain text',()=>{
 const rendered=renderTransactionalEmail({subject:'O’Neil & Partners: invoice',preheader:'Review your document',heading:'<img src=x onerror=alert(1)>',paragraphs:['A & B\nNext item'],action:{label:'Open workspace',url:'/dashboard'}});
 assert.match(rendered.html,/&lt;img/);assert.doesNotMatch(rendered.html,/<img/);assert.match(rendered.text,/A & B\nNext item/);assert.doesNotMatch(rendered.text,/&amp;/);assert.equal(rendered.subject,'O’Neil & Partners: invoice');assert.doesNotMatch(rendered.html,/gradient|\p{Extended_Pictographic}/u);
 assert.throws(()=>emailHeader('Title\r\nBcc: other@example.test'));assert.throws(()=>applicationEmailUrl('https://evil.example/reset'));assert.throws(()=>applicationEmailUrl('javascript:alert(1)'));
});
test('workspace balances preserve zero and separate currency amounts; unknown events are not raw labels',()=>{
 assert.equal(outstandingAmounts({},'EUR').length,1);assert.equal(outstandingAmounts({},'EUR')[0].currency,'EUR');
 const balances=outstandingAmounts({USD:1000,EUR:2000},'USD');assert.equal(balances.length,2);assert.equal(balances[0].currency,'USD');assert.equal(balances[1].currency,'EUR');
 assert.equal(activityLabel('request.email_sent'),'Document request sent');assert.equal(activityLabel('internal.private_event'),'Workspace activity recorded');
});
test('payment-status reads fail closed on authentication, API failures and invalid responses',async()=>{
 for(const status of [401,403,500])await assert.rejects(loadPaymentStatus(null,async()=>new Response('{}',{status})));
 await assert.rejects(loadPaymentStatus(null,async()=>new Response('not-json')));
 await assert.rejects(loadPaymentStatus(null,async()=>{throw Error('Network unavailable');}));
 const fetcher:typeof fetch=async url=>new Response(JSON.stringify(String(url).endsWith('/history')?[]:{tier:'free',status:'none'}));
 assert.equal((await loadPaymentStatus(null,fetcher)).state,'instructions');
 assert.equal((await loadPaymentStatus('a'.repeat(32),fetcher)).state,'unavailable');
});
