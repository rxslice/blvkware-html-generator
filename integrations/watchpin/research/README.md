# When does a changed MCP verdict mean the tools changed?

William Wheeler, BlvkWare, 26 December 2026, version 1.0. [Permanent study link](https://blvkware.dev/mcp-server-security-data/#drift-study). The aggregate data is available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Raw server content is excluded.

The snapshot and event window answer different questions. The snapshot counts endpoints ever seen with more than one fingerprint in the eligible cohort. The event table counts recorded transitions including repeats, across the archive from 16 to 25 December UTC, excluding backfill and initial discovery. The first qualifying observation in the event table is 16 December. A tool change takes precedence over a simultaneous verdict change. Event evidence codes compare normalized tool fingerprints and inspection rule versions. Neither means both values stayed fixed. Both means both changed. A fixed fingerprint does not cover instructions or all context. No causal or attack label is inferred.

Recalculate displayed proportions from aggregate.json using changed / total, any / operators, largest / changed and the mixed tools_changed count / total tools_changed. The weighted field is the arithmetic mean of each approximate operator's changed / eligible endpoints. The exact domain heuristic and aggregation over equivalent tables follow below. Public aggregates cannot independently reconstruct individual observations. Live reruns can change as the crawler advances.

```js
const HOSTED = ['workers.dev', 'pages.dev', 'vercel.app', 'netlify.app', 'onrender.com', 'up.railway.app', 'railway.app',
  'fly.dev', 'herokuapp.com', 'supabase.co', 'deno.dev', 'deno.net', 'replit.app', 'repl.co', 'github.io', 'glitch.me',
  'azurewebsites.net', 'azurecontainerapps.io', 'a.run.app', 'run.app', 'cloudfunctions.net', 'appspot.com', 'on.aws',
  'modal.run', 'ngrok-free.app', 'ngrok.app', 'ngrok.io', 'trycloudflare.com', 'koyeb.app', 'hf.space', 'lovable.app',
  'web.app', 'firebaseapp.com', 'ondigitalocean.app', 'herokudns.com', 'render.com', 'loca.lt'];
function domainOf(host) {
  const p = host.split('.');
  const hosted = HOSTED.find((h) => host.endsWith('.' + h));
  if (hosted) return p.slice(-(hosted.split('.').length + 1)).join('.');
  const sld = p.length >= 3 && p[p.length - 1].length === 2 && p[p.length - 2].length <= 3;
  return p.slice(sld ? -3 : -2).join('.');
}
```
```sql
SELECT lower(t.host) host, COUNT(*) n, SUM(EXISTS (SELECT 1 FROM watchpin_versions v WHERE v.endpoint=s.endpoint AND v.fingerprint<>s.fingerprint)) d, MAX(s.last_seen) stamp FROM watchpin_servers s JOIN watchpin_targets t ON t.endpoint=s.endpoint WHERE t.retired=0 AND s.profile IS NOT NULL AND s.checks>=2 AND s.last_seen-s.first_seen>=604800000 GROUP BY lower(t.host);
SELECT kind,CASE WHEN coalesce(fingerprint,'')='' OR coalesce(prev_fingerprint,'')='' OR coalesce(rules_version,'')='' OR coalesce(prev_rules_version,'')='' THEN 'unknown' WHEN fingerprint<>prev_fingerprint AND rules_version<>prev_rules_version THEN 'both' WHEN fingerprint<>prev_fingerprint THEN 'definition' WHEN rules_version<>prev_rules_version THEN 'rules' ELSE 'neither' END AS evidence,count(*) n,MIN(at) first_at,MAX(at) last_at,MAX(id) last_id FROM watchpin_events WHERE kind IN ('tools_changed','verdict_changed') AND backfilled=0 AND at>=1797379200000 AND at<1798243200000 GROUP BY 1,2
```

Group rows by domainOf(host), sum n and d within each group, then average d/n over the groups. Hosted domains and country suffixes are approximations, not verified corporate ownership. The sample excludes unprofiled, retired and short-observation listings. The window is too short to annualize.
