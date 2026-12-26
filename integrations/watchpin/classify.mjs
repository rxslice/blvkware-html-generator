// Node 22+. Reads Watchpin events JSON from stdin, no network or credentials.
export function classify(event) {
  if (event.kind === 'new') return 'first_seen';
  const {fingerprint:f, previousFingerprint:p, rulesVersion:r, previousRulesVersion:q} = event;
  if (!['tools_changed','verdict_changed'].includes(event.kind) || event.backfilled ||
      ![f,p,r,q].every(x => typeof x === 'string' && x.trim())) return 'unknown';
  if (f !== p) return r !== q ? 'mixed' : 'definition_changed';
  return r !== q ? 'rules_changed' : 'unexplained';
}
export function partition(page) {
  if (!Array.isArray(page.events)) throw Error('Expected a Watchpin events page');
  const counts = {first_seen:0,definition_changed:0,rules_changed:0,mixed:0,unexplained:0,unknown:0};
  const events = page.events.map(event => {
    const signal = classify(event);
    counts[signal]++;
    return {id:event.id,kind:event.kind,signal};
  });
  return {next:page.next,complete:page.complete,delayedHours:page.delayedHours,counts,events};
}
if (typeof process !== 'undefined' && process.argv?.[1] &&
    import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) input += chunk;
  console.log(JSON.stringify(partition(JSON.parse(input)), null, 2));
}
