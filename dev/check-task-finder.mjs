import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../docs/index.html',import.meta.url),'utf8');
const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(x=>x[1].includes('recommend_blvkware'))[1];
const tools=new Map(),nodes=new Map();
function getElementById(id){
  if(!nodes.has(id))nodes.set(id,{value:id==='task'?'cordon':'',addEventListener(){},replaceChildren(){}});
  return nodes.get(id);
}
const context={document:{getElementById},navigator:{modelContext:{registerTool:t=>tools.set(t.name,t)}},
  fetch:async()=>{throw Error('offline')},location:{origin:'https://blvkware.dev'},URL,AbortSignal,AbortController,addEventListener(){}};
runInNewContext(script,context,{timeout:1000});
async function call(name,query){return (await tools.get(name).execute({query})).content[0].text;}
const cases=[
  ['Find official domains for a brand','hallux_official_domains'],
  ['Is this login page a lookalike?','hallux_check_url'],
  ['Verify this URL belongs to the brand','hallux_check_url'],
  ['Record a timestamped receipt','witness_record'],
  ['Check a witness receipt','witness_verify'],
  ['Watchpin','watchpin_reputation'],
  ['Watch a pip dependency','hallux_watch'],
  ['Monitor MCP server changes','watchpin_monitor'],
  ['How much would my scans cost?','estimate_blvkware_usage'],
  ['Check requirements.txt before install','hallux_check_manifest'],
  ['Is this npm dependency real?','hallux_check'],
  ['Get the latest release wheel for a Python package','file_manifest'],
  ['Compare two model revisions on Hugging Face','file_compare'],
  ['Scan content already fetched from a URL','cordon_scan'],
  ['Check an MCP tool response for prompt injection','cordon_scan_tool_result'],
  ['Verify a signed receipt','cordon_scan'],
  ['Fetch a web page','cordon_read'],
  ['Validate package.json','hallux_check_manifest'],
  ['Alert when a release changes','file_check']
];
for(const [query,tool] of cases) {
  const picks=JSON.parse(await call('recommend_blvkware',query));
  assert.equal(picks[0]?.tool,tool,query);
  assert.ok((await call('search_blvkware',query)).includes(picks[0].guide));
}
assert.deepEqual(JSON.parse(await call('recommend_blvkware','unrelated weather forecast')),[]);
console.log('PASS local task recommendations and offline fallback',cases.length);
