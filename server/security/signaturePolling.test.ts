import test from 'node:test';
import assert from 'node:assert/strict';
import {nonOverlappingPoll} from '../../shared/nonOverlappingPoll';

test('slow signature polling never fans out concurrent requests and cleanup discards late responses',async()=>{
 let calls=0,resolve!:(value:number)=>void;const values:number[]=[];
 const poll=nonOverlappingPoll(()=>{calls++;return new Promise<number>(r=>{resolve=r;});},v=>values.push(v));
 const first=poll.run();await Promise.all([poll.run(),poll.run(),poll.run()]);assert.equal(calls,1);
 resolve(7);await first;assert.deepEqual(values,[7]);
 const second=poll.run();assert.equal(calls,2);poll.stop();resolve(8);await second;await poll.run();assert.equal(calls,2);assert.deepEqual(values,[7]);
});
test('a failed signature poll releases admission for a later retry',async()=>{
 let calls=0;const values:number[]=[];const poll=nonOverlappingPoll(async()=>{if(++calls===1)throw Error('synthetic transient failure');return 9;},v=>values.push(v));
 await poll.run();await poll.run();assert.equal(calls,2);assert.deepEqual(values,[9]);poll.stop();
});
