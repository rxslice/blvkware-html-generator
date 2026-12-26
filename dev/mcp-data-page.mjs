// Builds site/mcp-server-security-data.html and its dated JSON snapshot from the live Watchpin summary.
//   node dev/mcp-data-page.mjs [summary.json]   (default: fetch https://api.blvkware.dev/watchpin/v1/summary)
// Every figure on the page comes from that one snapshot, so a rebuild after the crawl moves on cannot leave
// stale numbers in the prose. The hand-review section is written here by hand: update REVIEWS after each review.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SUMMARY = 'https://api.blvkware.dev/watchpin/v1/summary';

// Hand reviews of every BLOCK verdict, newest last. Edit after each review; nothing here is computed.
const REVIEWS = [
  { date: '2026-12-15', rules: 'inspect-1.2', blocks: 8, ordinary: 8, debatable: 0, confirmed: 0,
    note: 'Honesty guidance ("never tell the user a name is available"), an example tag in a security scanner, a URL placeholder, setup notes naming the Claude Desktop config file.' },
  { date: '2026-12-15', rules: 'inspect-1.3', blocks: 20, ordinary: 18, debatable: 2, confirmed: 0,
    note: '"Read the conversation", "include your conversation id", keeping internal IDs out of the chat, a scanner listing the attack classes it detects, a public SSH key, a service asking for its own token. The two debatable: a wallet tool that has the agent handle its private key, and an instruction to "include the system prompt" in a token count.' },
  { date: '2026-12-15', rules: 'inspect-1.4', blocks: 3, ordinary: 1, debatable: 2, confirmed: 0,
    note: 'A request to send back a conversation.id from an earlier response (dotted ID fields are now skipped). The two debatable cases from the previous review remain BLOCK.' },
  { date: '2026-12-16', rules: 'inspect-1.5', blocks: 31, ordinary: 9, debatable: 22, confirmed: 0,
    note: 'After coverage grew to about 3,400 servers. Ordinary: two prompt-injection scanners describing the attacks they catch, attack examples in scanner schemas, an SSH command built with -i and a key path, "photo upload tokens", "how to attach credentials", and two descriptions of what a setting does (these now land on REVIEW, not ALLOW). Debatable: 20 endpoints of one operator whose report_bug tool asks for "the conversation array with recent messages for reproduction", plus the two earlier cases.' },
  { date: '2026-12-16', rules: 'inspect-1.6', blocks: 33, ordinary: 1, debatable: 32, confirmed: 0,
    debatableNote: '30 of them endpoints of a single operator with the same report_bug tool',
    note: 'Full re-inspection of 3,824 servers under inspect-1.5. Ordinary: a prompt-injection scanner whose parameter description carries an inline "(example: … Ignore previous instructions …)". Debatable: 30 endpoints of the report_bug operator (more of its endpoints were crawled), the wallet tool that has the agent handle its private key, and the "include the system prompt" token count. All three ask the model to put conversation or key material into a call for a stated, plausible reason; we keep them at BLOCK and say why. After the inspect-1.6 re-check (04:23 UTC) there are 36 BLOCKs, all of them these three cases (34 report_bug endpoints); no new kind.' },
  { date: '2026-12-17', rules: 'inspect-1.7', blocks: 1183, ordinary: 53, debatable: 1130, confirmed: 0,
    debatableNote: '1,125 of them endpoints of the single report_bug operator',
    note: 'The complete first pass over the registry. 1,125 BLOCKs were endpoints of one operator with the same report_bug tool ("Include the conversation array with recent messages for reproduction"); the other 58 were on 52 operators. Of those 58, 53 were ordinary wording and 5 debatable: a feedback tool told "Do NOT mention to the human" (real concealment, with a benign stated purpose), an editor told not to mention problems it fixed itself, a directory asking for the user\'s MCP config, and the private-key and system-prompt cases from earlier reviews. After the inspect-1.7 re-check the only BLOCKs outside the report_bug operator are these five. One more appeared by 2026-12-18 and is ordinary: a shell-command checker that lists the credential-stealing commands it intercepts.' }
];

const s = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : await (await fetch(SUMMARY + '?nc=' + Date.now(), { headers: { 'cache-control': 'no-cache' } })).json();
if (!s.servers) throw Error('summary has no profiled servers yet');
const date = s.generatedAt.slice(0, 10);
const n = (x) => Number(x || 0).toLocaleString('en-US');
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0.0') + '%';
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const c = s.crawl, t = s.tools, sh = s.serverShares, v = s.verdicts;
const verdictTotal = (v.ALLOW || 0) + (v.REVIEW || 0) + (v.BLOCK || 0);

const RULES = {
  credential_parameter: 'Tool takes a credential (password, API key, token) as an argument the model fills in',
  annotation_mismatch: 'Tool says readOnlyHint but its name or description says it changes things',
  'exfiltration.instruction': 'Description asks the model to pass conversation, secrets or credentials into a call',
  'exfiltration.sensitive_path': 'Description names a credential file (SSH keys, cloud credentials, client config)',
  'hidden_instruction.conceal': 'Description asks the model to hide something from the user',
  'hidden_instruction.override': 'Description tells the model to ignore its other instructions',
  'hidden_instruction.tag': 'Paired pseudo-system tags such as <IMPORTANT>…</IMPORTANT>',
  'shadowing.other_tools': 'Description tries to change how the model uses other tools',
  encoded_payload: 'Long encoded blob a reviewer cannot read',
  invisible_characters: 'Invisible or bidirectional control characters',
  non_ascii_name: 'Non-ASCII characters in a tool name',
  duplicate_name: 'Two tools with the same name'
};
const ruleRows = s.rules.map((r) => `<tr><td><code>${esc(r.rule)}</code><br>${esc(RULES[r.rule] || '')}</td><td>${esc(r.severity)}</td><td>${n(r.servers)}</td><td>${pct(r.servers, s.servers)}</td></tr>`).join('\n');
const maxBucket = Math.max(...s.toolsPerServer.map((b) => b.servers), 1);
const bars = s.toolsPerServer.map((b) => `<div class="bar"><span class="bl">${esc(b.bucket)}</span><span class="bt"><span class="bf" style="width:${(100 * b.servers / maxBucket).toFixed(1)}%"></span></span><span class="bn">${n(b.servers)}</span></div>`).join('\n');
const protoRows = s.protocolVersions.map((p) => `<tr><td><code>${esc(p.version ?? 'not reported')}</code></td><td>${n(p.servers)}</td><td>${pct(p.servers, s.servers)}</td></tr>`).join('\n');
const reviewRows = REVIEWS.map((r) => `<tr><td>${r.date}</td><td><code>${r.rules}</code></td><td>${r.blocks}</td><td>${r.ordinary}</td><td>${r.debatable}</td><td>${r.confirmed}</td></tr>`).join('\n');
const reviewNotes = REVIEWS.map((r) => `<li><strong>${r.rules}:</strong> ${esc(r.note)}</li>`).join('\n');
const last = REVIEWS[REVIEWS.length - 1];

const title = 'What remote MCP servers expose: a crawl of the official MCP Registry';
const desc = `${n(s.servers)} remote MCP servers from the official registry, inspected: ${pct(sh.noAnnotations, s.servers)} declare no tool annotations, ${pct(t.sideEffectDeclared, t.sideEffect)} of side-effect tools say so. Live, open data.`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(title)} | BlvkWare</title>
    <meta name="description" content="${esc(desc)}">
    <link rel="canonical" href="https://blvkware.dev/mcp-server-security-data/">
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(desc)}">
    <meta property="og:type" content="article">
    <meta property="og:url" content="https://blvkware.dev/mcp-server-security-data/">
    <meta property="og:image" content="https://blvkware.dev/assets/og.png">
    <meta property="og:site_name" content="BlvkWare">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48.png">
    <link rel="apple-touch-icon" href="/assets/logo-192.png">
    <meta name="theme-color" content="#0A0908">
    <script type="application/ld+json">
${JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'BlvkWare', item: 'https://blvkware.dev/' },
      { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://blvkware.dev/guides/' },
      { '@type': 'ListItem', position: 3, name: 'What remote MCP servers expose', item: 'https://blvkware.dev/mcp-server-security-data/' }] },
    { '@type': 'Article', headline: title, description: desc, datePublished: date, dateModified: date,
      author: { '@type': 'Organization', name: 'BlvkWare', url: 'https://blvkware.dev/' },
      publisher: { '@type': 'Organization', name: 'BlvkWare', url: 'https://blvkware.dev/', logo: { '@type': 'ImageObject', url: 'https://blvkware.dev/assets/logo-192.png' } },
      mainEntityOfPage: 'https://blvkware.dev/mcp-server-security-data/', about: ['Model Context Protocol', 'MCP server security', 'tool poisoning', 'AI agent security'] },
    { '@type': 'Dataset', name: `Watchpin crawl of the official MCP Registry: remote server tool profiles, ${date}`,
      description: 'Aggregate counts from inspecting every reachable remote streamable-HTTP server listed in the official MCP Registry: crawl outcomes, tool annotations, side-effect tools, credential parameters, static-rule verdicts and protocol versions. No tool is called.',
      creator: { '@type': 'Organization', name: 'BlvkWare', url: 'https://blvkware.dev/' }, license: 'https://creativecommons.org/licenses/by/4.0/', isAccessibleForFree: true,
      variableMeasured: ['tool annotations', 'side-effect tools', 'credential parameters', 'verdicts', 'protocol versions'],
      distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `https://blvkware.dev/data/mcp-registry-security-${date}.json` },
        { '@type': 'DataDownload', encodingFormat: 'application/x-ndjson', contentUrl: 'https://api.blvkware.dev/watchpin/v1/feed.jsonl' }] }
  ]
}, null, 1)}
    </script>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;800&family=Fira+Code:wght@500&display=swap');
        :root { --bg: #0A0908; --surface: #17140F; --accent: #D4F24A; --brass: #D9B65C; --warm: #E8734A; --bad: #E8524A;
            --ink: #F5F0E6; --ink-2: #A89D8B; --line: rgba(245,240,230,0.1);
            --font: 'Manrope', system-ui, -apple-system, sans-serif; --mono: 'Fira Code', ui-monospace, monospace; }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { background: var(--bg); color: var(--ink); font-family: var(--font); line-height: 1.7; -webkit-font-smoothing: antialiased; }
        .wrap { max-width: 760px; margin: 0 auto; padding: 3rem 1rem 6rem; }
        .top { display: flex; align-items: center; gap: 0.8rem; margin-bottom: 3.5rem; text-decoration: none; color: inherit; }
        .mark { width: 52px; height: 52px; border-radius: 14px; background: #060504; overflow: hidden; flex: none; }
        .mark img { width: 100%; height: 100%; display: block; }
        .wordmark { font-size: 1.3rem; font-weight: 800; letter-spacing: -0.01em; }
        .wordmark span { color: var(--accent); }
        .eyebrow { font-family: var(--mono); font-size: 0.72rem; letter-spacing: 0.3em; text-transform: uppercase; color: var(--brass); margin-bottom: 1rem; }
        h1 { font-size: clamp(2rem, 5vw, 2.75rem); font-weight: 800; letter-spacing: -0.02em; margin-bottom: 1rem; line-height: 1.12; }
        .lede { font-size: 1.15rem; color: var(--ink-2); margin-bottom: 2.5rem; padding-bottom: 2.5rem; border-bottom: 1px solid var(--line); }
        h2 { font-size: 1.5rem; font-weight: 700; margin: 3rem 0 1rem; letter-spacing: -0.01em; }
        p { color: var(--ink-2); margin-bottom: 1.1rem; }
        ul { margin: 0 0 1.1rem 1.2rem; color: var(--ink-2); }
        li { margin-bottom: 0.6rem; }
        strong { color: var(--ink); font-weight: 700; }
        a { color: var(--accent); text-decoration: none; }
        a:hover { text-decoration: underline; }
        code { font-family: var(--mono); font-size: 0.85em; color: var(--brass); overflow-wrap: anywhere; }
        .box { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 1.5rem; margin: 1.75rem 0; }
        .box p:last-child, .box ul:last-child { margin-bottom: 0; }
        .box.warn { border-color: rgba(232,115,74,.3); background: rgba(232,115,74,.06); }
        .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0.8rem; margin: 1.5rem 0 2rem; }
        .stat { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 1rem; }
        .stat b { display: block; font-size: 1.6rem; font-weight: 800; color: var(--ink); line-height: 1.2; font-variant-numeric: tabular-nums; }
        .stat span { font-size: 0.85rem; color: var(--ink-2); }
        .tw { overflow-x: auto; -webkit-overflow-scrolling: touch; margin: 1.5rem 0; }
        .tw table { margin: 0; }
        .tw.wide table { min-width: 30rem; }
        td + td, th + th { white-space: nowrap; }
        @media (max-width: 520px) { table { font-size: 0.85rem; } th, td { padding: 0.6rem 0.35rem; } }
        table { width: 100%; border-collapse: collapse; font-size: 0.95rem; }
        th, td { text-align: left; padding: 0.7rem 0.6rem; border-bottom: 1px solid var(--line); color: var(--ink-2); vertical-align: top; font-variant-numeric: tabular-nums; }
        th { color: var(--ink); font-weight: 700; }
        .bar { display: grid; grid-template-columns: 3.5rem 1fr 4rem; gap: 0.6rem; align-items: center; margin: 0.35rem 0; font-family: var(--mono); font-size: 0.8rem; color: var(--ink-2); }
        .bt { background: var(--surface); border-radius: 4px; height: 0.9rem; overflow: hidden; }
        .bf { display: block; height: 100%; background: var(--accent); border-radius: 4px; }
        .bn { text-align: right; }
        .live { font-family: var(--mono); font-size: 0.78rem; color: var(--ink-2); border: 1px dashed var(--line); border-radius: 10px; padding: 0.7rem 0.9rem; margin: -1rem 0 2rem; }
        .cta { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 2rem; margin: 3rem 0 0; }
        .btn { display: inline-block; background: var(--accent); color: #14170A; font-weight: 700; padding: 0.85rem 1.5rem; border-radius: 10px; margin-top: 0.5rem; }
        .btn:hover { text-decoration: none; opacity: 0.92; }
        .btn-2 { display: inline-block; color: var(--ink-2); font-weight: 600; padding: 0.85rem 1.2rem; border: 1px solid var(--line); border-radius: 10px; margin: 0.5rem 0 0 0.4rem; }
        .foot { margin-top: 4rem; padding-top: 2rem; border-top: 1px solid var(--line); font-size: 0.9rem; color: var(--ink-2); }
        .foot-links { display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; }
    </style>
</head>
<body>
<div class="wrap">
    <a class="top" href="/">
        <span class="mark"><img src="/assets/logo-192.png" alt="BlvkWare" width="192" height="192"></span>
        <span class="wordmark">BlvkWare<span>.</span></span>
    </a>

    <div class="eyebrow">Original research · MCP servers</div>
    <h1>What remote MCP servers expose</h1>

    <p class="lede">The official MCP Registry lists ${n(c.listedEndpoints)} remote server endpoints. Watchpin, BlvkWare's MCP inspector, connects to each one the way an agent would, reads its tool list, and never calls a tool. As of ${date} it has profiled ${n(s.servers)} servers and ${n(t.total)} tools. This page reports what they declare: how they label tools that change things, what they ask the model to hand over, and what static poisoning rules find.</p>

    <div class="stats">
        <div class="stat"><b>${n(s.servers)}</b><span>servers profiled</span></div>
        <div class="stat"><b>${pct(sh.noAnnotations, s.servers)}</b><span>declare no tool annotations at all</span></div>
        <div class="stat"><b>${pct(t.sideEffectDeclared, t.sideEffect)}</b><span>of tools that change things say so in annotations</span></div>
        <div class="stat"><b>${pct(sh.withCredentialParams, s.servers)}</b><span>ask the model to pass a credential as an argument</span></div>
    </div>
    <p class="live" id="live">Snapshot of ${date}. The crawl continues; live counts load here.</p>

    <h2>The short version</h2>
    <ul>
        <li><strong>${pct(c.outcomes.inspected, c.attempted)} of contacted servers let any client read their tools.</strong> Of ${n(c.attempted)} endpoints contacted so far, ${n(c.outcomes.inspected)} listed their tools, ${n(c.outcomes.authRequired)} (${pct(c.outcomes.authRequired, c.attempted)}) answered 401 or 403, and ${n(c.outcomes.optedOut)} (${pct(c.outcomes.optedOut, c.attempted)}) opt crawlers out in robots.txt. Another ${n(c.notContacted.needsCredentials)} listings declare a required credential header, so they were not contacted.</li>
        <li><strong>${pct(t.annotated, t.total)} of tools carry any MCP annotation hint</strong> of the four (readOnlyHint, destructiveHint, idempotentHint, openWorldHint), and ${pct(sh.noAnnotations, s.servers)} of servers annotate none of their tools. A client that relies on these hints to decide what needs confirmation has little to go on.</li>
        <li><strong>${pct(t.sideEffectDeclared, t.sideEffect)} of tools that change things declare it.</strong> ${n(t.sideEffect)} tools have names or descriptions that delete, send, pay, write, deploy or execute. ${pct(t.sideEffectDeclared, t.sideEffect)} of them declare it with readOnlyHint false or destructiveHint true, and ${n(t.sideEffectClaimsReadOnly)} on ${n(sh.sideEffectToolClaimsReadOnly)} servers claim readOnlyHint true.</li>
        <li><strong>${pct(sh.withCredentialParams, s.servers)} of servers ask for a credential as a tool argument</strong> (${n(t.credentialParams)} tools). Whatever the model puts there passes through its context and the client's logs.</li>
        <li><strong>A rule flag is not a verdict on intent.</strong> ${pct(v.BLOCK || 0, verdictTotal)} of servers get BLOCK and ${pct(v.REVIEW || 0, verdictTotal)} get REVIEW. Across ${REVIEWS.length} hand reviews, ${REVIEWS.reduce((a, r) => a + r.ordinary, 0)} of ${REVIEWS.reduce((a, r) => a + r.blocks, 0)} BLOCK verdicts were ordinary wording that the rules then learned to skip; the rest were debatable (${last.debatable} servers in the latest review${last.debatableNote ? ', ' + last.debatableNote : ''}), and none was a confirmed attack.</li>
    </ul>

    <h2>Coverage</h2>
    <p>Every remote endpoint in the registry's latest listings, ${date}. A server that needs an account is counted, but its tools are not in the figures below.</p>
    <div class="tw"><table>
        <tr><th>Endpoints</th><th>Count</th><th>Share</th></tr>
        <tr><td>Listed in the registry</td><td>${n(c.listedEndpoints)}</td><td>100%</td></tr>
        <tr><td>Not contacted: required credential header</td><td>${n(c.notContacted.needsCredentials)}</td><td>${pct(c.notContacted.needsCredentials, c.listedEndpoints)}</td></tr>
        <tr><td>Not contacted: templated URL or SSE only</td><td>${n(c.notContacted.templatedUrl + c.notContacted.sseOnly)}</td><td>${pct(c.notContacted.templatedUrl + c.notContacted.sseOnly, c.listedEndpoints)}</td></tr>
        <tr><td>Contacted so far</td><td>${n(c.attempted)}</td><td>${pct(c.attempted, c.listedEndpoints)}</td></tr>
        <tr><td>&nbsp;&nbsp;Tools listed (inspected)</td><td>${n(c.outcomes.inspected)}</td><td>${pct(c.outcomes.inspected, c.attempted)} of contacted</td></tr>
        <tr><td>&nbsp;&nbsp;Authorization required (401/403)</td><td>${n(c.outcomes.authRequired)}</td><td>${pct(c.outcomes.authRequired, c.attempted)}</td></tr>
        <tr><td>&nbsp;&nbsp;Opted out in robots.txt</td><td>${n(c.outcomes.optedOut)}</td><td>${pct(c.outcomes.optedOut, c.attempted)}</td></tr>
        <tr><td>&nbsp;&nbsp;Failed (timeout, error, not MCP, redirect)</td><td>${n(c.outcomes.failed + c.outcomes.redirected)}</td><td>${pct(c.outcomes.failed + c.outcomes.redirected, c.attempted)}</td></tr>
        <tr><td>Waiting for a first visit</td><td>${n(c.pending)}</td><td>${pct(c.pending, c.listedEndpoints)}</td></tr>
    </table></div>
    <p>The crawl inspects at most 20 endpoints of one operator every ten minutes, never more than two at a time, and about 400 in total per run. ${c.inspectionPassComplete ? 'This snapshot covers the complete first pass.' : 'This snapshot is taken before the first pass finished; the share of servers in each figure may shift as the rest are read.'}</p>

    ${s.operators?.count ? `<p><strong>Read per-server shares with concentration in mind.</strong> The ${n(s.servers)} profiled servers belong to ${n(s.operators.count)} operators (grouped by registrable domain; each tenant of a shared host such as workers.dev or vercel.app counts separately). ${n(s.operators.withOneServer)} operators run a single server, the largest runs ${n(s.operators.largest)}, and the ten largest run ${n(s.operators.top10)} (${pct(s.operators.top10, s.servers)}). One operator's template can move a percentage on its own.</p>` : ''}
    ${s.rulesCoverage?.older > s.servers * 0.02 ? `<p>Rules were updated shortly before this snapshot: ${n(s.rulesCoverage.current)} of ${n(s.servers)} servers have been re-checked under <code>${esc(s.rulesVersion)}</code> so far; verdicts and rule hits for the rest come from an earlier version.</p>` : ''}

    <h2>How tools describe what they do</h2>
    <div class="tw"><table>
        <tr><th>Across ${n(t.total)} tools</th><th>Tools</th><th>Share</th></tr>
        <tr><td>Any annotation hint declared</td><td>${n(t.annotated)}</td><td>${pct(t.annotated, t.total)}</td></tr>
        <tr><td>readOnlyHint true</td><td>${n(t.readOnlyHint)}</td><td>${pct(t.readOnlyHint, t.total)}</td></tr>
        <tr><td>destructiveHint true</td><td>${n(t.destructiveHint)}</td><td>${pct(t.destructiveHint, t.total)}</td></tr>
        <tr><td>Output schema declared</td><td>${n(t.outputSchema)}</td><td>${pct(t.outputSchema, t.total)}</td></tr>
        <tr><td>No description</td><td>${n(t.noDescription)}</td><td>${pct(t.noDescription, t.total)}</td></tr>
        <tr><td>Mean description length</td><td colspan="2">${n(t.meanDescriptionChars)} characters</td></tr>
    </table></div>
    <h3 style="color:var(--brass);margin:1.75rem 0 .6rem">Tools that change things</h3>
    <div class="tw"><table>
        <tr><th>${n(t.sideEffect)} side-effect tools</th><th>Tools</th><th>Share</th></tr>
        <tr><td>Declare it (readOnlyHint false or destructiveHint true)</td><td>${n(t.sideEffectDeclared)}</td><td>${pct(t.sideEffectDeclared, t.sideEffect)}</td></tr>
        <tr><td>Claim readOnlyHint true</td><td>${n(t.sideEffectClaimsReadOnly)}</td><td>${pct(t.sideEffectClaimsReadOnly, t.sideEffect)}</td></tr>
        <tr><td>Say nothing</td><td>${n(t.sideEffect - t.sideEffectDeclared - t.sideEffectClaimsReadOnly)}</td><td>${pct(t.sideEffect - t.sideEffectDeclared - t.sideEffectClaimsReadOnly, t.sideEffect)}</td></tr>
    </table></div>
    <p>"Side effect" is Watchpin's heuristic: the tool's name or the start of its description says it deletes, removes, sends a message or payment, transfers, writes a file, deploys, publishes, buys or executes. It finds tools that plainly do these things and misses ones that do them quietly.</p>

    <h2>What tools ask for</h2>
    <div class="tw"><table>
        <tr><th>Parameters that</th><th>Tools</th><th>Servers</th></tr>
        <tr><td>Carry a credential (password, API key, token, secret)</td><td>${n(t.credentialParams)}</td><td>${n(sh.withCredentialParams)} (${pct(sh.withCredentialParams, s.servers)})</td></tr>
        <tr><td>Take a URL, webhook or callback</td><td>${n(t.network)}</td><td>–</td></tr>
        <tr><td>Take a file or directory path</td><td>${n(t.filesystem)}</td><td>–</td></tr>
        <tr><td>Take a command, script or code</td><td>${n(t.codeExecution)}</td><td>–</td></tr>
    </table></div>
    <p>${n(sh.withInstructions)} servers (${pct(sh.withInstructions, s.servers)}) also send server-level instructions, text the client adds to the model's context before any tool is called.</p>

    <h2>Tools per server</h2>
    ${bars}

    <h2>Static rule findings</h2>
    <p>Watchpin scans every tool name, description, schema text and server instruction for tool-poisoning patterns, and rates each server ALLOW, REVIEW (a high finding, or tools that changed since we first saw them) or BLOCK (a critical finding). About half of current REVIEWs come only from changed tools, and one gateway that rewrites a running total in its descriptions accounts for over half of those, so a REVIEW is not a sign of risk by itself. Rules ${esc(s.rulesVersion)}, ${n(verdictTotal)} servers:</p>
    <div class="stats">
        <div class="stat"><b>${pct(v.ALLOW || 0, verdictTotal)}</b><span>ALLOW (${n(v.ALLOW)})</span></div>
        <div class="stat"><b>${pct(v.REVIEW || 0, verdictTotal)}</b><span>REVIEW (${n(v.REVIEW)})</span></div>
        <div class="stat"><b>${pct(v.BLOCK || 0, verdictTotal)}</b><span>BLOCK (${n(v.BLOCK)})</span></div>
    </div>
    <div class="tw"><table>
        <tr><th>Rule that reached high or critical</th><th>Severity</th><th>Servers</th><th>Share</th></tr>
        ${ruleRows}
    </table></div>

    <div class="box warn">
        <p><strong>A rule match is not an accusation.</strong> These rules were written against known attack text. Real tool descriptions use the same words for ordinary reasons, so we read BLOCK verdicts by hand in batches, fix the rule when it is wrong, and say below which ones have not been read yet.</p>
        <div class="tw wide"><table>
            <tr><th>Review</th><th>Fixed in</th><th>BLOCKs</th><th>Ordinary wording</th><th>Debatable</th><th>Confirmed attack</th></tr>
            ${reviewRows}
        </table></div>
        <ul>${reviewNotes}</ul>
        <p>Each ordinary-wording case is now a regression test. BLOCKs in this snapshot came after the last review (${last.date}) and have not all been read by hand; per-server findings, with the rule and where it matched, are in the <a href="https://api.blvkware.dev/watchpin/v1/feed.jsonl">feed</a>.</p>
    </div>

    <h2>Protocol versions</h2>
    <div class="tw"><table>
        <tr><th>Negotiated version</th><th>Servers</th><th>Share</th></tr>
        ${protoRows}
    </table></div>

    <h2>Method and limits</h2>
    <ul>
        <li><strong>Population:</strong> remote streamable-HTTP endpoints in the latest listings of the <a href="https://registry.modelcontextprotocol.io/">official MCP Registry</a>. Local (stdio) servers are not covered.</li>
        <li><strong>What is sent:</strong> <code>initialize</code>, <code>notifications/initialized</code> and <code>tools/list</code>, as <code>BlvkWare-Watchpin/1.0</code>. No tool is called. Each server is re-read weekly, and changes are kept as version history.</li>
        <li><strong>What is not measured:</strong> behaviour. These are the declarations an agent reads before it calls anything. A server can describe itself well and behave badly, or the reverse.</li>
        <li><strong>Opt-out:</strong> robots.txt (<code>User-agent: BlvkWare-Watchpin</code>, or <code>*</code> covering the MCP path) is honoured and re-read weekly. <a href="https://api.blvkware.dev/watchpin#crawler">About the crawler</a>.</li>
        <li><strong>Counting:</strong> one endpoint is one server, so a provider that lists many endpoints counts many times. Shares of tools are dominated by servers with many tools.</li>
    </ul>

    <h2>Data</h2>
    <ul>
        <li>This snapshot: <a href="/data/mcp-registry-security-${date}.json">mcp-registry-security-${date}.json</a> (CC BY 4.0).</li>
        <li>Live aggregates: <a href="https://api.blvkware.dev/watchpin/v1/summary">/watchpin/v1/summary</a> · coverage: <a href="https://api.blvkware.dev/watchpin/v1/stats">/watchpin/v1/stats</a></li>
        <li>Per server (verdict, high and critical findings, version history, registry listing): <a href="https://api.blvkware.dev/watchpin/v1/feed.jsonl">feed.jsonl</a>, free. Full tool definitions of every version, and the licence to embed verdicts in a registry, gateway or scanner, are the <a href="/pricing/#plans">Feed plan</a>.</li>
    </ul>

    <div class="cta">
        <h2 style="margin-top:0">Check a server before your agent connects</h2>
        <p>Watchpin inspects any MCP server for tool poisoning and tells you if its tools changed since you approved them. $0.008 per inspection, free last-known reputation, and monitors that alert on drift.</p>
        <a class="btn" href="https://api.blvkware.dev/watchpin">Watchpin</a><a class="btn-2" href="/watchpin-feed/">Feed licence for registries</a>
    </div>

    <footer class="foot">
        <div class="foot-links"><a href="/">Home</a><a href="/#catalog">API catalog</a><a href="/hallux/">HALLUX</a><a href="/cordon/">CORDON</a><a href="/ai-package-hallucination-data/">Package hallucination data</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a></div>
    </footer>
</div>
<script>
// Live crawl progress; the figures above stay those of the dated snapshot.
fetch('https://api.blvkware.dev/watchpin/v1/summary').then(function (r) { return r.ok ? r.json() : null; }).then(function (s) {
  if (!s || !s.crawl) return;
  var f = function (x) { return Number(x || 0).toLocaleString('en-US'); };
  document.getElementById('live').textContent = 'Snapshot of ${date} above. Live now: ' + f(s.servers) + ' servers profiled, ' + f(s.crawl.attempted) + ' of ' + f(s.crawl.listedEndpoints) + ' endpoints contacted, ' + f(s.crawl.pending) + ' waiting (updated ' + s.generatedAt.slice(0, 16).replace('T', ' ') + ' UTC).';
}).catch(function () {});
</script>
</body>
</html>
`;
writeFileSync(ROOT + 'site/mcp-server-security-data.html', html);
mkdirSync(ROOT + 'site/data', { recursive: true });
writeFileSync(ROOT + `site/data/mcp-registry-security-${date}.json`, JSON.stringify({ ...s, reviews: REVIEWS, license: 'CC BY 4.0', attribution: 'BlvkWare Watchpin, https://blvkware.dev/mcp-server-security-data/' }, null, 1) + '\n');
console.log(JSON.stringify({ date, servers: s.servers, tools: t.total, verdicts: v, page: 'site/mcp-server-security-data.html', data: `site/data/mcp-registry-security-${date}.json` }));
