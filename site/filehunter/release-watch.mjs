
// FileHunter release watch. Run under Node 22+ with a persistent working directory.
import {mkdir,readFile,writeFile,rename,unlink,open} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';

const watchHost = 'https://filehunter.blvkware.dev/v1/';
const demand = (condition,message) => { if (!condition) throw new Error(message); };
async function loadJson(path) {
  try { return JSON.parse(await readFile(path,'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
}
async function inspectEvidence(packet,client) {
  const {record,inspection} = packet;
  demand(record?.schema === 'filehunter-watch/1' && inspection,'Invalid evidence format');
  demand(await verifyReceipt(inspection,await client.jwks(),{content:canonical(record)}),'Invalid CORDON signature or modified record');
  return inspection.verdict === 'clean' && inspection.risk === 0 ? 'clear' : 'review';
}
export async function watch({source,project,revision,directory,paid=false,request=fetch,client}) {
  demand(['github','pypi','huggingface'].includes(source) && typeof project === 'string' && project.length<=160 &&
    project.split('/').length === (source==='pypi'?1:2) && project.split('/').every(x=>/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(x)),'Invalid public project');
  demand(!revision || (typeof revision==='string' && revision.length<=160 && !revision.startsWith('--')),'Invalid revision');
  const args = {source,project,...(revision?{revision}:{})};
  const folder = join(directory,await hash(canonical(args)));
  await mkdir(folder,{recursive:true,mode:0o700});
  const path = join(folder,'latest.json'), lock = join(folder,'in-progress');
  const handle = await open(lock,'wx',0o600).catch(e=>{
    if (e.code==='EEXIST') throw Error('Concurrent or uncertain prior check. Reconcile before removing '+lock);
    throw e;
  });
  await handle.close();
  let uncertain = false;
  try {
    const previous = await loadJson(path);
    const service = client || createCordonClient({apiKey:paid ? process.env.BLVKWARE_API_KEY : undefined});
    if (previous !== undefined) {
      await inspectEvidence(previous,service);
      demand(canonical(previous.record.target)===canonical(args),'Wrong baseline');
    }
    const response = await request(watchHost+'file_check',{method:'POST',redirect:'error',
      signal:AbortSignal.timeout(30000),headers:{'content-type':'application/json'},body:JSON.stringify(args)});
    demand(response.ok,'FileHunter HTTP '+response.status+'; keeping prior baseline');
    const info = await response.json();
    demand(info.source===source && info.project===project && typeof info.revision==='string' && !!info.revision &&
      /^[a-f0-9]{64}$/.test(info.snapshot_sha256) && Number.isSafeInteger(info.file_count) && info.file_count>=0 &&
      Number.isSafeInteger(info.missing_digests) && info.missing_digests>=0 && info.missing_digests<=info.file_count,
      'Incomplete provider evidence');
    const old = previous?.record.snapshot_sha256;
    if (old===info.snapshot_sha256) return {status:'unchanged',snapshot_sha256:old,scan_requested:false,
      decision:previous.inspection.verdict==='clean' && previous.inspection.risk===0 ? 'clear':'review',path};
    const record = {schema:'filehunter-watch/1',target:args,revision:info.revision,snapshot_sha256:info.snapshot_sha256,
      file_count:info.file_count,missing_digests:info.missing_digests,previous_sha256:old||null};
    const content = canonical(record);
    demand(encoder.encode(content).length<=16000,'Record exceeds one scan unit');
    if (paid) {
      demand(/^bk_live_[A-Za-z0-9_-]+$/.test(process.env.BLVKWARE_API_KEY || ''),'Set BLVKWARE_API_KEY before using --paid');
      await writeFile(lock,JSON.stringify({record,started:new Date().toISOString()}));
      uncertain = true;
    }
    const inspection = await service.scan(content,{format:'text',mode:'flag'});
    const packet = {record,inspection};
    const decision = await inspectEvidence(packet,service);
    const age = Date.now()-Date.parse(inspection.checkedAt);
    demand(age>=-30000 && age<=300000,'Stale scan receipt');
    const payload = JSON.stringify(packet,null,2)+'\n';
    const archive = join(folder,await hash(payload)+'.json');
    await writeFile(archive,payload,{flag:'wx',mode:0o600});
    await writeFile(path+'.new',payload,{flag:'wx',mode:0o600});
    await rename(path+'.new',path);
    uncertain = false;
    return {status:previous?'changed':'baseline',decision,scan_requested:true,revision:record.revision,
      snapshot_sha256:record.snapshot_sha256,previous_sha256:old||null,missing_digests:record.missing_digests,archive,path};
  } finally {
    if (!uncertain) await unlink(lock);
  }
}
async function main(argv) {
  if (argv[0]==='verify' && argv.length===2) {
    const packet = await loadJson(argv[1]);
    demand(packet,'Evidence file not found');
    return {signature:'valid',decision:await inspectEvidence(packet,createCordonClient()),record:packet.record};
  }
  const paid = argv.at(-1)==='--paid';
  if (paid) argv.pop();
  demand(argv.length===2 || argv.length===3,'Usage: node release-watch.mjs SOURCE PROJECT [REVISION] [--paid] | verify FILE');
  const [source,project,revision] = argv;
  return watch({source,project,revision,directory:resolve('.filehunter-watch'),paid});
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const report = await main(process.argv.slice(2));
    console.log(JSON.stringify(report));
    process.exitCode = report.decision==='review'?3:report.status==='changed'?2:0;
  } catch (e) {
    console.error(JSON.stringify({status:'error',message:e.message}));
    process.exitCode = 1;
  }
}
