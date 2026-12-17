// Operator-run, free-tier smoke check. No credentials, payments or retries of API calls.
import assert from 'node:assert/strict';
import { toolResultText, verifyReceipt } from '../docs/assets/cordon-client.mjs';

const site = 'https://blvkware.dev';
const hallux = 'https://api.blvkware.dev/hallux';
const cordon = 'https://cordon.blvkware.dev';
const filehunter = 'https://filehunter.blvkware.dev';
const protocol = '2025-06-18';
const accept = 'application/json, text/event-stream';
const timeout = 20_000;

async function request(url, { body, headers = {}, statuses = [200] } = {}) {
  const r = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { accept, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(timeout),
  });
  if (!statuses.includes(r.status)) {
    await r.body?.cancel();
    throw new Error(`${new URL(url).pathname} HTTP ${r.status} (expected ${statuses.join(' or ')})`);
  }
  return r;
}

async function json(url, options) {
  return (await request(url, options)).json();
}

async function rpc(url, message, headers) {
  const r = await request(url, {
    body: { jsonrpc: '2.0', ...message }, headers,
    statuses: message.id === undefined ? [200, 202, 204] : [200],
  });
  if (message.id === undefined) {
    await r.body?.cancel();
    return {};
  }
  let reply;
  if (r.headers.get('content-type')?.includes('text/event-stream')) {
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    try {
      let buffer = '';
      while (buffer.length <= 128_000 && !reply) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += value;
        while (!reply && /\r?\n\r?\n/.test(buffer)) {
          const sep = /\r?\n\r?\n/.exec(buffer);
          const event = buffer.slice(0, sep.index);
          buffer = buffer.slice(sep.index + sep[0].length);
          const chunks = event.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).replace(/^ /, ''));
          if (!chunks.length) continue;
          const candidate = JSON.parse(chunks.join('\n'));
          if (candidate.id === message.id) reply = candidate;
        }
      }
    } finally {
      await reader.cancel();
    }
  } else {
    reply = await r.json();
  }
  assert(reply && reply.id === message.id && !reply.error && reply.result, `${message.method}: no successful JSON-RPC result`);
  return { result: reply.result, session: r.headers.get('mcp-session-id') };
}

async function checkMcp(base, card, health, expectedTools) {
  const url = base + '/mcp';
  assert.equal(card.endpoint, url, 'published MCP endpoint disagrees');
  const init = await rpc(url, { id: 1, method: 'initialize', params: {
    protocolVersion: protocol, capabilities: {}, clientInfo: { name: 'blvkware-live-smoke', version: '1.0.0' },
  } });
  assert.equal(init.result.protocolVersion, protocol, 'unexpected MCP protocol version');
  assert.equal(init.result.serverInfo.name, card.serverInfo.name);
  assert.equal(init.result.serverInfo.version, health.version, 'MCP and health versions disagree');
  assert.equal(card.serverInfo.version, health.version, 'published MCP version disagrees with live health');
  const headers = { 'MCP-Protocol-Version': protocol, ...(init.session ? { 'Mcp-Session-Id': init.session } : {}) };
  await rpc(url, { method: 'notifications/initialized' }, headers);
  const { result } = await rpc(url, { id: 2, method: 'tools/list' }, headers);
  const live = new Set(result.tools.map(t => t.name));
  const published = new Set(card.tools.map(t => t.name));
  assert.deepEqual(published, live, card.serverInfo.name + ' live tools differ from published card');
  for (const tool of expectedTools) assert(live.has(tool) && published.has(tool), `missing documented tool: ${tool}`);
}

// Pages and this job start concurrently on push. Wait for the matching static
// cards before spending any free-tier units. Scheduled checks never wait.
if (process.env.GITHUB_EVENT_NAME === 'push') {
  const {readFile} = await import('node:fs/promises');
  const {setTimeout:delay} = await import('node:timers/promises');
  const paths = ['/.well-known/mcp/server-cards.json','/.well-known/mcp/filehunter.json','/filehunter/tools.json'];
  const expected = await Promise.all(paths.map(async path =>
    JSON.parse(await readFile(new URL('../docs' + path, import.meta.url), 'utf8'))));
  const deadline = Date.now() + 120_000;
  for (;;) {
    try {
      const live = await Promise.all(paths.map(path => json(site + path, {headers:{'Cache-Control':'no-cache'}})));
      assert.deepEqual(live,expected,'Published discovery files have not caught up with the release');
      break;
    } catch (error) {
      if (Date.now() >= deadline) throw error;
      console.log('Waiting for Pages to publish discovery files');
      await delay(10000);
    }
  }
}

const checks = [
  ['Public skills match their published SHA-256 digests', async () => {
    const {skills} = await json(site + '/.well-known/agent-skills/index.json');
    for (const name of ['filehunter','watchpin','hallux-verify-identifiers','cordon-safe-reading']) {
      const skill = skills.find(entry => entry.name === name);
      assert.equal(skill?.url, site + '/.well-known/agent-skills/' + name + '/SKILL.md');
      const bytes = await (await request(skill.url)).arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256',bytes);
      assert.equal(skill.digest,'sha256:' + Buffer.from(digest).toString('hex'), name + ' skill changed');
    }
  }],
  ['Live checkout configuration and webhook method guard', async () => {
    const config = await json(hallux + '/v1/billing/config');
    const p = config.paddle;
    assert.equal(config.mode, 'live', 'PayPal mode is not live');
    assert.equal(p?.environment, 'live', 'Paddle environment is not live');
    assert.equal(p?.available, true, 'Paddle checkout is not available');
    assert(typeof p.client_token === 'string' && p.client_token.startsWith('live_'), 'live client token unavailable');
    assert.deepEqual(Object.keys(p.prices || {}).sort(), ['feed-annual', 'feed-monthly', 'team-annual', 'team-monthly']);
    assert(Object.values(p.prices).every(id => typeof id === 'string' && /^pri_[a-z0-9]+$/.test(id)), 'invalid public price identifier');
    const res = await request('https://api.blvkware.dev/webhooks/paddle', { statuses: [405] });
    await res.body?.cancel();
  }],
  ['HALLUX REST resolves a known package', async () => {
    const r = await json(hallux + '/v1/check/pkg.pypi/requests');
    assert.equal(r.verdict, 'exists');
    assert.equal(r.namespace, 'pkg.pypi');
    assert.equal(r.value, 'requests');
    assert.equal(r.evidence.registryStatus, 'found');
  }],
  ['CORDON reads a known public page', async () => {
    const r = await json(cordon + '/v1/read?url=https%3A%2F%2Fblvkware.dev%2Fpricing%2F');
    assert.equal(r.upstreamStatus, 200);
    assert.equal(r.verdict, 'clean');
    assert.match(r.markdown, /prepaid/i);
  }],
  ['CORDON verifies a live signed structured scan', async () => {
    const result = { title: 'Release check', count: 1 };
    const r = await json(cordon + '/v1/scan-tool-result', { body: { result } });
    assert.equal(r.verdict, 'clean');
    assert.equal(r.billing?.tier, 'free');
    assert.equal(r.billing?.charged, 1);
    const jwks = await json(cordon + '/.well-known/jwks.json');
    assert(await verifyReceipt(r, jwks, { content: toolResultText(result) }), 'receipt did not verify against public keys and expected input');
  }],
  ['MCP health, discovery and tool lists agree', async () => {
    const [{ servers }, h, c] = await Promise.all([
      json(site + '/.well-known/mcp/server-cards.json'), json(hallux + '/v1/health'), json(cordon + '/v1/health'),
    ]);
    assert.equal(h.status, 'ok'); assert.equal(c.status, 'ok');
    assert.equal(c.receipts, true);
    await Promise.all([
      checkMcp(hallux, servers.find(s => s.serverInfo.name === 'hallux'), h, ['hallux_check', 'hallux_check_command', 'hallux_check_manifest']),
      checkMcp(cordon, servers.find(s => s.serverInfo.name === 'cordon'), c, ['cordon_read', 'cordon_scan', 'cordon_scan_tool_result']),
    ]);
  }],
  ['FileHunter MCP, OpenAPI, manifest and published client agree', async () => {
    const [card, health, spec, schema, client, checksum] = await Promise.all([
      json(site + '/.well-known/mcp/filehunter.json'), json(filehunter + '/health'),
      json(filehunter + '/openapi.json'), json(site + '/filehunter/tools.json'),
      request(site + '/filehunter/filehunter.mjs').then(r => r.arrayBuffer()), request(site + '/filehunter/filehunter.sha256').then(r => r.text())
    ]);
    assert.equal(health.status, 'ok');
    const names = ['file_search', 'file_manifest', 'file_verify', 'file_verify_batch', 'file_check', 'file_compare'];
    await checkMcp(filehunter, card, health, names);
    for (const name of names) {
      assert(spec.paths['/v1/' + name]?.post, 'Missing HTTP operation ' + name);
      assert((schema.tools || schema).some(t => t.name === name && t.inputSchema && t.outputSchema), 'Missing schema ' + name);
    }
    const digest = await crypto.subtle.digest('SHA-256', client);
    assert.equal(checksum.trim(), Buffer.from(digest).toString('hex') + '  filehunter.mjs');
    const data = await json(filehunter + '/v1/file_manifest', {body:{source:'pypi', project:'httpx', revision:'0.28.1', extension:'whl'}});
    assert.equal(data.items[0].filename, 'httpx-0.28.1-py3-none-any.whl');
    const batch = await json(filehunter + '/v1/file_verify_batch', {body:{
      source:'pypi',project:'httpx',revision:'0.28.1',files:[
        {filename:data.items[0].filename,sha256:data.items[0].sha256},
        {filename:'missing-test-file.whl',sha256:'0'.repeat(64)}
      ]}});
    assert.equal(batch.all_matched,false);
    assert.deepEqual(batch.counts,{match:1,mismatch:0,unknown:1});
    assert.match(data.items[0].sha256, /^[a-f0-9]{64}$/);
  }],
  ['Published rates, purchase links and prepaid packs agree', async () => {
    const [{ entries }, h, c] = await Promise.all([
      json(site + '/.well-known/ai-catalog.json'), json(hallux + '/v1/pricing'), json(cordon + '/v1/pricing'),
    ]);
    const hp = entries.find(e => e.id === 'hallux').pricing;
    const cp = entries.find(e => e.id === 'cordon').pricing;
    assert.equal(h.currency, 'USD'); assert.equal(c.currency, 'USD');
    assert.equal(hp.amount, h.price_per_identifier);
    assert.equal(cp.amount, c.unit_price_usd);
    assert.equal(h.price_per_identifier, c.unit_price_usd, 'shared credit rates disagree');
    assert.equal(hp.buy, h.buy); assert.equal(h.buy, c.api_key.buy);
    assert.deepEqual(hp.purchasable.map(p => [p.id, p.usd, p.credits]), h.packs.map(p => [p.id, p.amount, p.credits]));
  }],
];
const outcomes = await Promise.allSettled(checks.map(([, check]) => check()));
for (const [i, outcome] of outcomes.entries()) {
  if (outcome.status === 'fulfilled') console.log('PASS ' + checks[i][0]);
  else {
    console.error('FAIL ' + checks[i][0] + ': ' + outcome.reason.message);
    process.exitCode = 1;
  }
}
console.log('Coverage: free public API and checkout readiness only. No purchase, settlement, paid key, or admin check performed.');
