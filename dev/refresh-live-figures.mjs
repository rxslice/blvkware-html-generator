// Refreshes the coverage figures that pages publish as static fallbacks, from one Watchpin summary snapshot.
//   node dev/refresh-live-figures.mjs summary.json
// The pages also load live counts in the browser; this keeps the markup that crawlers, agents and no-JS readers see
// in step with the crawl. Only elements with these ids are touched, so prose and dated studies stay as written.
// Run by .github/workflows/refresh-dataset-figures.yml together with dev/mcp-data-page.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const s = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const c = s.crawl || {};
const counts = { listed: c.listedEndpoints, contacted: c.attempted, inspected: c.outcomes && c.outcomes.inspected, drift: s.serversWithToolDrift, notContacted: c.notContacted && c.notContacted.total, pending: c.pending };
for (const [k, v] of Object.entries(counts)) if (!Number.isSafeInteger(v) || v < 0) throw Error(`summary field ${k} is not a count: ${v}`);
if (typeof s.generatedAt !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s.generatedAt)) throw Error('summary has no generatedAt');
// Coverage can only grow between crawls; a large drop means a partial or broken summary, so nothing is written.
const n = (x) => x.toLocaleString('en-US');

function setText(html, id, value, file) {
  const re = new RegExp(`(<[a-z0-9]+[^>]*\\bid="${id}"[^>]*>)([^<]*)(</)`);
  if (!re.test(html)) throw Error(`${file}: no element with id="${id}"`);
  return html.replace(re, (_, open, _old, close) => open + value + close);
}
function previous(html, id) { const m = html.match(new RegExp(`id="${id}"[^>]*>([0-9,]+)<`)); return m ? Number(m[1].replace(/,/g, '')) : null; }

const feed = 'site/watchpin-feed.html';
let html = readFileSync(ROOT + feed, 'utf8');
const before = previous(html, 'c-listed');
if (before && counts.listed < before * 0.8) throw Error(`listed endpoints fell from ${before} to ${counts.listed}; refusing to publish`);
html = setText(html, 'c-listed', n(counts.listed), feed);
html = setText(html, 'c-contacted', n(counts.contacted), feed);
html = setText(html, 'c-servers', n(counts.inspected), feed);
html = setText(html, 'c-drift', n(counts.drift), feed);
const when = s.generatedAt.slice(0, 16).replace('T', ' ');
html = setText(html, 'live', `Snapshot: ${when} UTC. ${c.inspectionPassComplete ? 'First eligible inspection pass complete' : n(counts.pending) + ' eligible endpoints waiting for a first visit'}; ${n(counts.notContacted)} listed endpoints were not contacted.`, feed);
writeFileSync(ROOT + feed, html);
console.log(JSON.stringify({ page: feed, generatedAt: s.generatedAt, ...counts }));
