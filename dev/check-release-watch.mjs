import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {watch} from '../docs/filehunter/release-watch.mjs';

async function fixture(t) {
  const directory=await mkdtemp(join(tmpdir(),'fh-watch-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'test'};
  const state={calls:0,version:'1'};
  const client={
    jwks:async()=>({keys:[jwk]}),
    scan:async content=>{
      state.calls++;
      const contentSha256=Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(content))).toString('hex');
      const fields={checkedAt:new Date().toISOString(),contentSha256,risk:0,rulesVersion:'test',sanitizedSha256:contentSha256,verdict:'clean'};
      const signature=Buffer.from(await crypto.subtle.sign('Ed25519',pair.privateKey,Buffer.from(JSON.stringify(fields)))).toString('base64url');
      return {...fields,sanitized:content,receipt:{signature,covers:Object.keys(fields),keyId:'test',alg:'Ed25519',canonicalization:'RFC8785'}};
    }
  };
  const request=async (url,opts)=>{
    assert.equal(url,'https://filehunter.blvkware.dev/v1/file_check');
    assert.equal(opts.headers.authorization,undefined);
    return Response.json({...JSON.parse(opts.body),revision:state.version,file_count:2,missing_digests:0,snapshot_sha256:state.version.repeat(64)});
  };
  return {state,client,check:paid=>watch({source:'pypi',project:'sample',directory,request,client,paid})};
}
test('one scan per snapshot, archive retained, altered state rejected',async t=>{
  const {state,check}=await fixture(t);
  const baseline=await check();
  assert.equal(baseline.status,'baseline');
  assert.equal((await check()).scan_requested,false);
  state.version='2';
  const changed=await check();
  assert.equal(changed.status,'changed');
  assert.equal(changed.previous_sha256,baseline.snapshot_sha256);
  assert.equal(JSON.parse(await readFile(baseline.archive)).record.revision,'1');
  const packet=JSON.parse(await readFile(changed.path));
  packet.record.revision='forged';
  await writeFile(changed.path,JSON.stringify(packet));
  await assert.rejects(check(),/Invalid CORDON/);
  assert.equal(state.calls,2);
});
test('ambiguous paid submission stops a retry before another scan',async t=>{
  const {client,check}=await fixture(t);
  const old=process.env.BLVKWARE_API_KEY;
  t.after(()=>{if(old===undefined) delete process.env.BLVKWARE_API_KEY;else process.env.BLVKWARE_API_KEY=old});
  delete process.env.BLVKWARE_API_KEY;
  await assert.rejects(check(true),/BLVKWARE_API_KEY/);
  process.env.BLVKWARE_API_KEY='bk_live_simulated';
  let attempts=0;
  client.scan=async()=>{attempts++;throw Error('uncertain')};
  await assert.rejects(check(true),/uncertain/);
  await assert.rejects(check(true),/Reconcile/);
  assert.equal(attempts,1);
});
