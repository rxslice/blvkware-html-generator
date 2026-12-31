import assert from 'node:assert/strict';
const site='https://blvkware.dev', api='https://api.blvkware.dev';
const get=async url=>{const r=await fetch(url);assert.equal(r.status,200,url);return r.json()};
const mcp=api+'/watchpin/mcp';
const call=async (method,params={})=>{
 const r=await fetch(mcp,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',method,params,id:1})});
 assert.equal(r.status,200);const data=await r.json();assert(!data.error);return data.result;
};
const init=await call('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'discovery-check',version:'1.0'}});
const card=await get(site+'/.well-known/mcp/watchpin.json');
assert.equal(card.serverInfo.version,init.serverInfo.version);
assert.equal(card.endpoint,mcp);
const names=(await call('tools/list')).tools.map(t=>t.name).sort();
assert.deepEqual(names,card.tools.map(t=>t.name).sort());
const entry=(await get(site+'/.well-known/ai-catalog.json')).entries.find(e=>e.id==='watchpin-v2');
assert.equal(entry.mcp,mcp);assert.deepEqual(names,entry.tools.sort());
const spec=await get(entry.url);
for(const domain of [site,api]){
 const doc=await get(domain+'/openapi.json');
 for(const [path,item] of Object.entries(spec.paths)){
  const {servers,...methods}=doc.paths[path];
  assert.deepEqual(methods,item);
  assert.equal((servers||doc.servers)[0].url,api);
 }
 assert((await (await fetch(domain+'/llms.txt')).text()).includes(mcp));
}
console.log('Watchpin live MCP, catalogs and HTTP specifications agree');
