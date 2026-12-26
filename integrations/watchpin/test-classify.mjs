import assert from 'node:assert/strict';
import {partition} from './classify.mjs';
const row = {kind:'verdict_changed', fingerprint:'a',previousFingerprint:'a',rulesVersion:'1',previousRulesVersion:'1'};
const events = [{kind:'new'},{kind:'tools_changed',fingerprint:'b'},{rulesVersion:'2'},
  {kind:'tools_changed',fingerprint:'b',rulesVersion:'2'},{},{previousRulesVersion:null},{backfilled:true}]
  .map((event,id)=>({...row,...event,id}));
const result=partition({events,next:7,complete:false,delayedHours:24});
assert.deepEqual(result.events.map(e=>e.signal),['first_seen','definition_changed','rules_changed','mixed','unexplained','unknown','unknown']);
assert.deepEqual([result.next,result.complete,result.delayedHours,result.counts.unknown],[7,false,24,2]);
assert.throws(()=>partition({error:'bad_kind'}));
console.log('Event classification checks passed');
