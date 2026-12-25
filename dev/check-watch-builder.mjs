import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../docs/hallux/index.html',import.meta.url),'utf8');
const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(x=>x[1].includes("'.watch-box'"))[1];
const fields={};
for(const name of ['source','url','names','json','price','copy','notice','balance','coverage']){
  fields[name]={value:'',addEventListener(type,listener){this[type]=listener}};
}
const document={querySelector:()=>({}),getElementById:id=>fields[id.slice(6)]};
let tool;
const events={};
let registrations=0;
runInNewContext(script,{document,URL,AbortController,addEventListener(name,fn){events[name]=fn}},{timeout:1000});
document.modelContext={registerTool(t){tool=t;registrations++}};
events.pageshow();events.pageshow();
assert.equal(registrations,1);
events.pagehide();events.pageshow();
assert.equal(registrations,2);
const {source,url,names,json,copy,price}=fields;
assert.equal(copy.disabled,true);
source.value='pkg.pypi';
url.value='https://hooks.domain.org/changes';
names.value='My_Pkg\nmy-pkg\nhttpx';
names.input();
assert.equal(copy.disabled,false);
assert.equal(JSON.parse(json.textContent).identifiers.length,2);
assert.match(price.textContent,/50 credits \(\$0\.04\)/);
source.value='pkg.npm';
names.value='@team/package';
source.input();
assert.equal(JSON.parse(json.textContent).identifiers[0].namespace,'pkg.npm');
for (const target of ['http://public.org','https://localhost','https://127.0.0.1','https://domain.org/?key=test','https://a:b@domain.org']) {
  url.value=target;url.input();
  assert.equal(copy.disabled,true);
  assert.equal(json.textContent,'');
}
url.value='https://hooks.domain.org/';
for(const v of ['pip install x','a@1.0',Array.from({length:101},(_,i)=>'pkg'+i).join('\n')]){
  names.value=v;names.input();assert.equal(copy.disabled,true);
}
assert.equal(tool.name,'prepare_hallux_watch');
const input={namespace:'pkg.pypi',names:['One_Name','one-name','httpx'],callbackUrl:'https://hooks.domain.org/'};
const read=async args=>JSON.parse((await tool.execute(args)).content[0].text);
const quote=await read(input);
assert.equal(quote.usd,'0.04');
assert.equal(quote.credits,50);
assert.equal(quote.submitted,false);
assert.equal(quote.fullPeriods,undefined);
assert.equal((await read({...input,availableCredits:0})).shortfallCredits,50);
assert.equal((await read({...input,availableCredits:49})).shortfallCredits,1);
assert.equal((await read({...input,availableCredits:50})).fullPeriods,1);
assert.equal((await read({...input,availableCredits:6250})).fullPeriods,125);
assert.ok((await read({...input,availableCredits:-1})).error);
fields.balance.value='49'; source.value='pkg.pypi'; names.value='one\ntwo';fields.balance.input();
assert.match(fields.coverage.textContent,/Short by 1 credits?/);
fields.balance.value='50';fields.balance.input();
assert.match(fields.coverage.textContent,/No top-up needed/);
assert.deepEqual(Object.keys(JSON.parse(json.textContent)).sort(),['callbackUrl','identifiers']);
assert.equal(quote.arguments.identifiers.length,2);
assert.equal(quote.requiresRenewalApproval,true);
for(const patch of [{namespace:'other'},{names:[]},{names:[3]},{callbackUrl:'https://localhost'},{callbackUrl:'https://hooks.domain.org/?key=private'}]){
  const bad=await read({...input,...patch});
  assert.ok(bad.error && !bad.arguments && !bad.submitted);
  assert.ok(!JSON.stringify(bad).includes('private'));
}
console.log('PASS watch preparation, pricing, deduplication and invalid input');
