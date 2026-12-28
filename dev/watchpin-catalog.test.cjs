// Run with node --test dev/watchpin-catalog.test.cjs
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const test = require('node:test');
const js = fs.readFileSync('site/watchpin-check.js', 'utf8');
const api = { crypto: require('node:crypto').webcrypto, URL, TextEncoder, AbortController, setTimeout, clearTimeout };
vm.runInNewContext(js.slice(0, js.lastIndexOf("  if (document.readyState")) + 'Object.assign(globalThis,{parse,evidence,enrich,snapshot,render});})();',api);
const data = JSON.parse(fs.readFileSync('docs'+api.snapshot));
test('snapshot keys and count relationships',()=>{
  assert.equal(Object.keys(data.index).length,2297);
  for (const [key,r] of Object.entries(data.index)) {
    assert.match(key,/^[a-f0-9]{32}$/);
    if ('common' in r) assert.ok(r.common>=0 && r.common<=Math.min(r.Docker,r.ToolHive));
  }
});
test('exact URLs and credential rejection',()=>{
  assert.equal(api.parse('https://EXAMPLE.org/X https://example.org/X https://example.org/x https://example.org/X/').length,3);
  for(const url of ['https://u:p@example.org/mcp','https://example.org/?key=abc','https://example.org/#a'])
    assert.equal(api.parse(url)[0].kind,'bad');
});
test('source differences never assign a verdict',async()=>{
  for(const [endpoint,re] of [['https://mcp.stripe.com',/24 names in common/],['https://mcp.notion.com/mcp',/0 names in common/],['https://learn.microsoft.com/api/mcp',/same tool names/],['https://mcp.notion.com/MCP',/No exact match/]]) {
    const r={endpoint,state:'unknown'};
    await api.evidence(r,data);
    assert.match(r.catalog,re);
    assert.equal(r.state,'unknown');
    assert.equal(r.verdict,undefined);
  }
});
test('snapshot failure preserves observations',async()=>{
  api.fetch=async()=>({ok:false});
  const rows=[{endpoint:'https://example.org/',state:'seen',versions:3}];
  assert.equal(await api.enrich(rows),rows);
  assert.equal(rows[0].versions,3);
});

test('declaration baselines match count-bearing sources',()=>{
  assert.equal(Object.keys(data.declaredNameDigests).length,50);
  for(const [key,rec] of Object.entries(data.index)){
    for(const k of ['ToolHive','Docker']){
      if(Number.isInteger(rec[k])) assert.match(data.declaredNameDigests[key][k],/^[a-f0-9]{64}$/);
    }
    if ('common' in rec) assert.equal(data.declaredNameDigests[key].Docker === data.declaredNameDigests[key].ToolHive,
      rec.common === rec.Docker && rec.common === rec.ToolHive);
  }
});
