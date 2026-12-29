import test from 'node:test';
import assert from 'node:assert/strict';
import { paymentStatus } from '../../client/src/lib/paymentStatus';
const ref='a'.repeat(32),other='b'.repeat(32),now=new Date('2026-12-02T12:00:00Z');
const active={tier:'pro',status:'active',currentPeriodEnd:'2027-01-01T12:00:00Z'};
const approved={payment_reference:ref,status:'approved',verification:{activationDate:'2026-12-01T12:00:00Z',expirationDate:'2027-01-01T12:00:00Z'}};
test('activation requires owned approved receipt, committed dates and current entitlement',()=>{
 assert.equal(paymentStatus(null,[approved],active,now),'instructions');
 assert.equal(paymentStatus('invalid',[approved],active,now),'unavailable');
 assert.equal(paymentStatus(other,[approved],active,now),'unavailable');
 assert.equal(paymentStatus(ref,[],active,now),'unavailable');
 assert.equal(paymentStatus(ref,[approved],active,now),'activated');
 assert.equal(paymentStatus(ref,[approved],active,now),'activated');
 assert.equal(paymentStatus(ref,[{...approved,verification:null}],active,now),'unavailable');
 assert.equal(paymentStatus(ref,[approved],{...active,tier:'free',status:'expired'},now),'inactive');
 assert.equal(paymentStatus(ref,[approved],{...active,currentPeriodEnd:'2026-12-01'},now),'inactive');
 for(const [status,expected]of [['initiated','not-submitted'],['pending','pending'],['rejected','rejected'],['expired','inactive'],['reversed','inactive'],['unknown','unavailable']]as const)assert.equal(paymentStatus(ref,[{...approved,status}],active,now),expected);
});
