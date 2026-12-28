"""Build public catalog evidence. Requires Python 3.12 and PyYAML.
Inputs in current directory: connectors.html from https://www.claude.com/connectors, mcp-registry.tgz and toolhive-catalog.tgz from
codeload.github.com/{docker/mcp-registry,stacklok/toolhive-catalog}/tar.gz/refs/heads/main,
pages = JSON array of consecutive GitHub registry pages (limit 100, follow nextCursor).
Use a fresh empty directory for every snapshot. Never contact listed servers.
"""
import sys,json,re,collections,tarfile,hashlib,yaml,datetime
from urllib.parse import urlsplit
day=datetime.date.fromisoformat(sys.argv[1]).isoformat()
records=collections.defaultdict(dict)
sets=collections.defaultdict(dict)
pins={}
def clean(raw):
    if not isinstance(raw,str) or not re.fullmatch(r'https://[A-Za-z0-9.-]+(?:/[A-Za-z0-9_./~-]*)?',raw):return
    u=urlsplit(raw)
    if not re.fullmatch(r'(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}',u.hostname):return
    if u.hostname.endswith(('.test','.local','.internal','.example','.invalid','.localhost','.lan','.home','.arpa')) or any(x in ('example','localhost','local','test','staging','sandbox') for x in u.hostname.split('.')):return
    if any(x in ('.','..') or len(x)>60 or re.search(r'[0-9a-fA-F]{16}|[0-9]{8}|[A-Za-z0-9]{32}|[0-9a-f]{8}-[0-9a-f]{4}',x) for x in u.path.split('/')):return
    return 'https://'+u.hostname+(u.path or '/')
def add(source,url,slug,tools=None):
    endpoint=clean(url)
    if not endpoint:return
    if not re.fullmatch('[a-zA-Z0-9_.-]+',slug):return
    if source in records[endpoint] and records[endpoint][source][0]!=slug:
        raise ValueError('ambiguous source '+endpoint)
    row=[slug]
    if tools and all(isinstance(t,str) and t.strip()==t and t for t in tools) and len(set(tools))==len(tools):
        sets[endpoint][source]=set(tools)
        row.extend([len(tools),hashlib.sha256(json.dumps(sorted(tools),separators=(',',':')).encode()).hexdigest()])
    records[endpoint][source]=row
for src,name in [('Docker','mcp-registry'),('ToolHive','toolhive-catalog')]:
    with tarfile.open(name+'.tgz') as archive:
        pins[src]=archive.pax_headers['comment']
        assert re.fullmatch('[0-9a-f]{40}',pins[src])
        for file in archive:
            if not file.isfile():continue
            slug=file.name.split('/')[-2] if '/' in file.name else ''
            if src=='Docker' and re.fullmatch('[^/]+/servers/[^/]+/server.yaml',file.name):
                obj=yaml.safe_load(archive.extractfile(file))
                if obj.get('type')!='remote':continue
                path=file.name.rsplit('/',1)[0]+'/tools.json'
                tools=json.load(archive.extractfile(path)) if path in archive.getnames() else []
                add(src,obj['remote']['url'],slug,[t.get('name') for t in tools])
            if src=='ToolHive' and re.fullmatch('[^/]+/registries/toolhive/servers/[^/]+/server.json',file.name):
                obj=json.load(archive.extractfile(file))
                for r in obj.get('remotes',[]):
                    meta=obj['_meta']['io.modelcontextprotocol.registry/publisher-provided']['io.github.stacklok'][r['url']]
                    if meta.get('status')=='Active':add(src,r['url'],slug,meta.get('tools'))
pages=json.load(open('pages'))
for page in pages:
    for item in page['servers']:
        meta=item['_meta']['io.modelcontextprotocol.registry/official']
        if meta.get('status')!='active' or meta.get('isLatest') is not True:continue
        for r in item['server'].get('remotes',[]):
            url=clean(r.get('url'))
            if url:records[url]['GitHub']=[]
#EXTRA
# Parse public Claude directory records as JSON data, without running page scripts.
page=open('connectors.html').read()
chunks=re.findall(r'self\.__next_f\.push\((\[1,.*?\])\)</script>',page)
payload=''.join(json.loads(c)[1] for c in chunks)
decoder=json.JSONDecoder()
for m in re.finditer(r'\{"_id":',payload):
    try: item,_=decoder.raw_decode(payload,m.start())
    except ValueError:continue
    if item.get('type')=='remote':
        add('Claude',item.get('serverUrl'),item['slug'])
assert sum('Claude' in v for v in records.values())>900
for url,pair in sets.items():
    if len(pair)==2:
        a,b=pair.values()
        records[url]['common']=len(a&b)
output=dict(asOf=day,commits=pins,githubPages=len(pages),githubEntries=sum(len(p['servers']) for p in pages),githubMore=bool(pages[-1]['metadata'].get('nextCursor')),endpoints=dict(sorted(records.items())))
json.dump(output,open('catalog.json','w'),separators=(',',':'))
for s in ['Docker','ToolHive','GitHub','common']:
    print(s,sum(s in v for v in records.values()),sum(s in v for v in sets.values()))
print(len(records),len(sets),sum(len(v)==2 and v['Docker']!=v['ToolHive'] for v in sets.values()))
# Public lookup index. Keep URLs local, store only membership and aggregate evidence.
assert not output['githubMore'] and len(records)>2000
index={}
fingerprints={}
for url,rec in sorted(records.items()):
    key=hashlib.sha256(url.encode()).hexdigest()[:32]
    assert key not in index
    for k in ('ToolHive','Docker'):
        if len(rec.get(k,[]))==3: fingerprints.setdefault(key,{})[k]=rec[k][2]
    index[key]={k:(v if k=='common' else v[1] if len(v)>1 else None) for k,v in rec.items()}
public={k:v for k,v in output.items() if k!='endpoints'}
public['sources']={'GitHub':'https://api.mcp.github.com/v0.1/servers','Claude':'https://www.claude.com/connectors','Docker':'https://github.com/docker/mcp-registry','ToolHive':'https://github.com/stacklok/toolhive-catalog'}
public['format']='Exact HTTPS URL (lowercase host, preserve path, empty path becomes /), first 32 hex characters of SHA-256. Values are declared name counts or null if unavailable. common counts shared names between Docker and ToolHive. No verdicts.'
public['index']=index
public['declaredNameDigests']=fingerprints
public['digestMethod']='SHA-256 of sorted distinct tool names, JSON ASCII compact array. Compare within one source only. Catalog changes cannot establish publisher action.'
json.dump(public,open('watchpin-catalog-'+day+'.json','w'),separators=(',',':'))
