import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { cards } from '../site/desk.mjs'
import worker from '../edge/vera-chat.mjs'

const handler = process.argv[2] ? (await import(pathToFileURL(process.argv[2]).href)).default : worker
const cases = [
  ['What does the Stripe upgrade assessment cost?', null, 'stripe0', 'stripe'],
  ['Is Watchpin Feed monthly?', null, 'feed0', 'feed'],
  ['How much does that cost?', 'feed', 'feed0', 'feed'],
  ['How do you check npm packages?', null, 'hallux0', 'hallux'],
  ['How does CORDON scan webpages?', null, 'cordon0', 'cordon']
]
function envFor(id, unavailable = false, blockedAt = 0) {
  const calls = { ai: 0, quota: 0 }
  const env = {
    DB: { prepare(sql) { return {
      bind() { return {
        async first() { assert.match(sql,/INSERT INTO quota/); calls.quota++; return calls.quota === blockedAt ? null : {n:2} },
        async run() { throw new Error('Unexpected mutation') }
      } }
    } } },
    AI: { async run(_model, input) {
      calls.ai++
      assert.equal(input.messages[0].role, 'system')
      if (unavailable) throw new Error('Simulated AI outage')
      return {response:id}
    } }
  }
  return {env,calls}
}
function request(q, prior) {
  const body = JSON.stringify({q,prior})
  return new Request('https://blvkware.dev/vera/chat',{method:'POST',headers:{
    Origin:'https://blvkware.dev','Content-Type':'application/json',
    'Content-Length':String(Buffer.byteLength(body)),'CF-Connecting-IP':'192.0.2.1'
  },body})
}
for (const [q, prior, id, key] of cases) {
  const {env,calls}=envFor(id)
  const r=await handler.fetch(request(q,prior),env)
  assert.equal(r.status,200,q)
  const data=await r.json()
  assert.deepEqual(data.parts,[{key,sentence:cards[key][1].split(/(?<=[.?]) /)[Number(id.match(/\d+$/)[0])]}],q)
  assert.equal(calls.ai,1)
  assert.equal(calls.quota,2)
}
const {env,calls}=envFor('feed0',true)
const failed=await handler.fetch(request('Watchpin Feed pricing?',null),env)
assert.equal(failed.status,503)
assert.deepEqual(await failed.json(),{})
assert.equal(calls.ai,1)
assert.equal(calls.quota,2)

// Exercise the router without letting a correct AI guess mask a broken fallback.
for (const [q,prior,key] of [
  ['Stripe upgrade assessment cost?',null,'stripe'],
  ['How much does it cost?','feed','feed'],
  ['How much is CORDON?','feed','cordon']
]) {
  const {env,calls}=envFor('NONE')
  const response=await handler.fetch(request(q,prior),env)
  assert.equal(response.status,200,q)
  assert.equal(response.headers.get('cache-control'),'no-store')
  const {parts}=await response.json()
  assert.ok(parts.length && parts.every(p=>p.key===key),q)
  assert.equal(parts[0].sentence,cards[key][1].split(/(?<=[.?]) /)[key==='cordon'?1:0])
  assert.deepEqual(calls,{ai:1,quota:2})
}

// Rejected requests must stop before AI billing and return no user data.
for (const [q,blockedAt,status] of [
  ['Contact me at example@example.invalid',0,400],
  ['Feed price?',1,429],
  ['Feed price?',2,429]
]) {
  const {env,calls}=envFor('feed0',false,blockedAt)
  const response=await handler.fetch(request(q,null),env)
  assert.equal(response.status,status)
  assert.deepEqual(await response.json(),{})
  assert.deepEqual(calls,{ai:0,quota:blockedAt})
}
console.log('12 VERA handler checks passed with offline AI and quota stubs')
