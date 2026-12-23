import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {runInNewContext} from "node:vm";
const html = readFileSync(new URL("../docs/pricing/index.html",import.meta.url),"utf8");
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(x=>x[1].includes("estimate_blvkware_usage"))[1];
const inputs = Object.fromEntries([...html.matchAll(/<input name="(\w+)" value="(\d+)"/g)].map(([,name,n])=>[name,{valueAsNumber:+n,labels:[{textContent:name}]}]));
const output = {};
let tool, refresh;
const form = {elements:{namedItem:k=>inputs[k]},addEventListener(event,handler){if(event==="input") refresh=handler}};
const section = {dataset:{rate:html.match(/data-rate="([^"]+)"/)[1]},querySelector:s=>s==="form"?form:output};
const document = {getElementById:id=>id==="estimate"?section:{},modelContext:{registerTool:t=>{tool=t}}};
runInNewContext(script,{document,navigator:{},console},{timeout:1000});
assert.equal(output.textContent,"$1.60 for 2,000 credits");
assert.equal(tool.name,"estimate_blvkware_usage");
const value = async v=>JSON.parse((await tool.execute(v)).content[0].text);
for(const [key,cost] of Object.entries({identifiers:"0.0008",urls:"0.0024",pages:"0.0016",blocks:"0.0008",inspections:"0.0080",monitors:"1.0000",watches:"0.0200",audits:"49.0000"}))
  assert.equal((await value({[key]:1})).usd,cost);
assert.equal((await value({identifiers:6250})).usd,"5.0000");
assert.equal((await value({pages:0})).usd,"0.0000");
for(const args of [{},{pages:-1},{audits:0.1},{identifiers:100000001},{extra:1},{blocks:"2"}]) await assert.rejects(value(args));
inputs.audits.valueAsNumber=1;refresh();assert.match(output.textContent,/^\$50\.60 /);
inputs.pages.valueAsNumber=NaN;refresh();assert.match(output.textContent,/whole numbers/);
for(const [identifiers,plan,cost] of [[373750,'Prepaid','299.0000'],[373751,'Team','299.0000'],[5000001,'Team','299.0008'],[6501250,'Team','1500.0000'],[6501251,'Feed','1500.0000'],[25000001,'Feed','1500.0008']]) {
  const {monthly}=await value({identifiers});
  assert.equal(monthly.plan,plan);
  assert.equal(monthly.estimated_usd,cost);
  assert.equal(monthly.purchase_requires_approval,true);
}
assert.equal((await value({audits:10,monitors:1000,watches:100})).monthly.api_credits,0);
assert.equal((await value({urls:1000})).monthly.api_credits,3000);
console.log("PASS pricing UI logic and WebMCP estimates");
