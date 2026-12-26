import { snapshot } from './snapshot.mjs';
import check from './zuplo/watchpin.ts';
import assert from 'node:assert/strict';
const endpoint = 'https://example.org/mcp';
const a = 'a'.repeat(64), b = 'b'.repeat(64);
const data = {endpoint, known:true, lastInspected:new Date().toISOString(),fingerprint:b};
const mock = o => async () => Response.json({...data,...o});
const config = await snapshot(endpoint,a,mock({}));
assert.equal(config.approved,a);
assert.equal(config.observed,b);
for (const o of [{known:false},{endpoint:'https://wrong.test/'},{fingerprint:'x'},{lastInspected:null}]) {
  await assert.rejects(snapshot(endpoint,a,mock(o)));
}
await assert.rejects(snapshot(endpoint+'?token=invalid',a,mock({})));
for(const [override,expected] of [[{},'changed'],[{approved:b},null],[{inspected:1},'unknown'],[{inspected:Date.now()},'unknown'],[{observed:''},'unknown']]) {
  let msg=null;
  const req = new Request(endpoint);
  assert.equal(await check(req,{log:{info:x=>msg=x}},{...config,...override}),req);
  assert.equal(msg,expected && 'watchpin='+expected);
}
console.log('Snapshot and Zuplo checks passed');
