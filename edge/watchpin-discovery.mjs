const api='https://api.blvkware.dev', base='/watchpin/v2', mcp='/watchpin/mcp';
const paths={"/watchpin/v2/assess":{"post":{"operationId":"watchpinAssess","summary":"Assess what an agent is about to connect to, install, download or read","requestBody":{"required":true,"content":{"application/json":{"schema":{"type":"object","properties":{"server":{"type":"string","description":"https URL of a remote MCP endpoint"},"inspect":{"description":"true: live inspection (10 credits). false: last record only. auto (default): inspect when there is no record or it is over 24 hours old.","oneOf":[{"type":"boolean"},{"type":"string","enum":["auto"]}]},"pin":{"type":"string","description":"Fingerprint from an earlier inspection, to report drift against it"},"packages":{"type":"array","items":{},"description":"HALLUX identifiers, e.g. pkg.npm:react or {namespace, value, version}"},"command":{"type":"string","description":"An install command; packages are extracted"},"repository":{"type":"string","description":"GitHub owner/repo (checked by HALLUX)"},"release":{"type":"object","properties":{"source":{"type":"string","enum":["github","pypi","huggingface"]},"project":{"type":"string"},"revision":{"type":"string"},"previous_sha256":{"type":"string"},"files":{"type":"array","maxItems":25,"items":{"type":"object","properties":{"filename":{"type":"string"},"sha256":{"type":"string"}},"required":["filename","sha256"]}}},"required":["source","project"]},"content":{"type":"string","description":"Text or HTML to scan with CORDON (stored as SHA-256 only)"},"documentationUrl":{"type":"string","description":"A public page to read and scan with CORDON"},"urls":{"type":"array","items":{"type":"string"},"description":"URLs to check with HALLUX ORIGIN"},"brand":{"type":"string"}}}}}},"responses":{"200":{"description":"Assessment: verdict (ALLOW, UNVERIFIED, REVIEW, BLOCK), recommended_action, reasons, parts, unknowns, limits, coverage, history, billing, provenance"},"400":{"description":"Invalid input; nothing was charged"},"401":{"description":"Invalid API key"},"402":{"description":"Every engine that applies needs credits"}}}},"/watchpin/v2/assessments/{id}":{"get":{"operationId":"watchpinAssessment","summary":"Retrieve a stored assessment","parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"The stored assessment"},"404":{"description":"Not found"}}}},"/watchpin/v2/history":{"get":{"operationId":"watchpinHistory","summary":"Observation history for one subject across engines (counts; full rows for Team and Feed keys)","parameters":[{"name":"subject","in":"query","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"History"}}}}};
const intro='Watchpin unified assessment: POST '+api+base+'/assess. OpenAPI: '+api+base+'/openapi.json. MCP (Streamable HTTP): '+api+mcp+' — watchpin_assess, watchpin_history, watchpin_get_assessment. Docs: https://blvkware.dev/watchpin/. Free allowance, then engine credits. Check unknowns before acting.';
const input=paths[base+'/assess'].post.requestBody.content['application/json'].schema;
const lookup=(key,description)=>({type:'object',properties:{[key]:{type:'string',description}},required:[key],additionalProperties:false});
const tools=[
 {name:'watchpin_assess',description:'Assess an MCP server, package, content or release before use. Supply at least one subject. Uses free allowance or paid engine credits and stores evidence. Omitted inspect uses cached records only. Set inspect=true only with permission for a live inspection (10 additional credits). Review unknowns. ALLOW is not proof of safety.',inputSchema:{...input,properties:{...input.properties,inspect:{type:'boolean',default:false,description:'Request a live inspection'}},additionalProperties:false},annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false,openWorldHint:true}},
 {name:'watchpin_history',description:'Look up observation counts by exact subject. Team and Feed credentials may return evidence.',inputSchema:lookup('subject','Exact subject, e.g. https://learn.microsoft.com/api/mcp'),annotations:{readOnlyHint:true}},
 {name:'watchpin_get_assessment',description:'Retrieve a stored Watchpin assessment with its evidence by ID. Keep the ID private.',inputSchema:lookup('id','Assessment ID starting with wpa_'),annotations:{readOnlyHint:true}}
];
async function docs(req,env,path){
 const res=await env.API.fetch(req);
 if(req.method!=='GET'||res.status!==200)return res;
 try{
 const data=await res.clone().text();
 let out;
 if(path==='/openapi.json'){
 const spec=JSON.parse(data);
 for(const [k,v] of Object.entries(paths))spec.paths[k]??=v;
 out=JSON.stringify(spec);
 }else out=data.includes('/watchpin/mcp')?data:data+'\n\n## Watchpin v2\n'+intro+'\n';
 const headers=new Headers(res.headers);
 for(const k of ['content-length','content-encoding','etag','last-modified','content-md5','digest'])headers.delete(k);
 headers.append('link','<'+api+mcp+'>; rel="service"; title="Watchpin MCP"');
 return new Response(out,{headers});
 }catch{return res}
}
async function serve(req,env){
 const {pathname}=new URL(req.url);
 if(pathname==='/openapi.json'||pathname==='/llms.txt')return docs(req,env,pathname);
 if(pathname!==mcp)return new Response(null,{status:404});
 const origin=req.headers.get('origin');
 if(origin&&!['https://blvkware.dev',api].includes(origin))return new Response(null,{status:403});
 const headers={'cache-control':'no-store','access-control-allow-origin':origin||'https://blvkware.dev','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type,authorization,mcp-protocol-version,x-api-key','vary':'Origin'};
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return new Response(null,{status:405,headers:{...headers,allow:'POST, OPTIONS'}});
 let id=null;
 const send=o=>Response.json({jsonrpc:'2.0',id,...o},{headers});
 const err=(code,message)=>send({error:{code,message}});
 if(!/^application\/json\b/i.test(req.headers.get('content-type')||''))return new Response(null,{status:415});
 if(+req.headers.get('content-length')>524288)return new Response(null,{status:413});
 let b;
 try{const raw=await req.text();if(raw.length>524288)return new Response(null,{status:413});b=JSON.parse(raw)}catch{return err(-32700,'Parse error')}
 if(b?.jsonrpc!=='2.0'||typeof b.method!=='string')return err(-32600,'Invalid request');
 if(b.id===undefined)return new Response(null,{status:202,headers});
 if(!['string','number'].includes(typeof b.id))return err(-32600,'Invalid id');
 id=b.id;
 const p=b.params||{};
 if(b.method==='initialize')return send({result:{protocolVersion:['2025-11-25','2025-06-18','2025-03-26'].includes(p.protocolVersion)?p.protocolVersion:'2025-06-18',capabilities:{tools:{listChanged:false}},serverInfo:{name:'watchpin',version:'2.0.0',websiteUrl:'https://blvkware.dev/watchpin/'}}});
 if(b.method==='ping')return send({result:{}});
 if(b.method==='tools/list')return send({result:{tools}});
 if(b.method!=='tools/call')return err(-32601,'Method not found');
 const a=p.arguments,t=tools.find(x=>x.name===p.name);
 if(!t||!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!Object.hasOwn(t.inputSchema.properties,k)))return err(-32602,'Invalid tool or arguments');
 const h=new Headers({'content-type':'application/json'});
 for(const k of ['authorization','x-api-key','cf-connecting-ip'])if(req.headers.has(k))h.set(k,req.headers.get(k));
 let path,method='GET',body;
 if(t===tools[0]){
 if(a.inspect!==undefined&&typeof a.inspect!=='boolean')return err(-32602,'Expected boolean inspect');
 path='/assess';method='POST';body=JSON.stringify({inspect:false,...a});
 }else if(t===tools[1]){
 if(typeof a.subject!=='string'||!a.subject.trim()||a.subject.length>2048)return err(-32602,'Expected subject');
 path='/history?subject='+encodeURIComponent(a.subject);
 }else{
 if(typeof a.id!=='string'||!/^wpa_[a-f0-9]{32}$/.test(a.id))return err(-32602,'Invalid assessment ID');
 path='/assessments/'+a.id;
 }
 try{
 const res=await env.WATCHPIN.fetch(api+base+path,{headers:h,method,body});
 const data=await res.json();
 return send({result:{isError:!res.ok,content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data}});
 }catch{return err(-32603,'Service unavailable. Reconcile before retrying.')}
}
export default {fetch:serve};
