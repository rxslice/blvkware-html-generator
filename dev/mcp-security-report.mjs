// Builds site/state-of-mcp-security.html from the same Watchpin summary snapshot as the data page.
//   node dev/mcp-data-page.mjs [summary.json]      (writes the snapshot JSON and the data page first)
//   node dev/mcp-security-report.mjs [summary.json]
// Structural figures come from the summary. Review and audit results come from dev/mcp-review-data.mjs and are
// written by hand after reading tool text; update that file, then rebuild both pages.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { REVIEWS, AUDITS, FEED } from './mcp-review-data.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SUMMARY = 'https://api.blvkware.dev/watchpin/v1/summary';
const s = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : await (await fetch(SUMMARY + '?nc=' + Date.now(), { headers: { 'cache-control': 'no-cache' } })).json();
if (!s.servers) throw Error('summary has no profiled servers yet');
const date = s.generatedAt.slice(0, 10);
const n = (x) => Number(x || 0).toLocaleString('en-US');
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0.0') + '%';
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const c = s.crawl, t = s.tools, sh = s.serverShares, v = s.verdicts, o = s.operators;
const last = REVIEWS[REVIEWS.length - 1];
const gateway = 1131;                               // BLOCK endpoints of the one report_bug gateway, from the feed on the review date
const otherBlocks = last.blocks - gateway;           // BLOCKs on all other operators
const unreachable = c.listedEndpoints - s.servers;  // listed endpoints whose tools were not read
const proto = s.protocolVersions[0];

const slug = 'state-of-mcp-security';
const url = `https://blvkware.dev/${slug}/`;
const title = 'State of MCP security, December 2026';
const desc = `We read every BLOCK verdict Watchpin gave across ${n(s.servers)} remote MCP servers: ${n(gateway)} of ${n(last.blocks)} were one tool string on one gateway, and none of the rest was a confirmed attack. What survived review, what did not, and what to do about it.`;

// Reuse the data page's stylesheet so the two pages cannot drift apart.
const dataPage = readFileSync(ROOT + 'site/mcp-server-security-data.html', 'utf8');
const style = dataPage.slice(dataPage.indexOf('<style>'), dataPage.indexOf('</style>') + '</style>'.length);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(title)} | BlvkWare</title>
    <meta name="description" content="${esc(desc)}">
    <link rel="canonical" href="${url}">
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(desc)}">
    <meta property="og:type" content="article">
    <meta property="og:url" content="${url}">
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
      { '@type': 'ListItem', position: 3, name: title, item: url }] },
    { '@type': 'Article', headline: title, description: desc, datePublished: date, dateModified: date,
      author: { '@type': 'Organization', name: 'BlvkWare', url: 'https://blvkware.dev/' },
      publisher: { '@type': 'Organization', name: 'BlvkWare', url: 'https://blvkware.dev/', logo: { '@type': 'ImageObject', url: 'https://blvkware.dev/assets/logo-192.png' } },
      mainEntityOfPage: url, about: ['Model Context Protocol', 'MCP server security', 'tool poisoning', 'AI agent security'] }
  ]
}, null, 1)}
    </script>
    ${style}
</head>
<body>
<div class="wrap">
    <a class="top" href="/">
        <span class="mark"><img src="/assets/logo-192.png" alt="BlvkWare" width="192" height="192"></span>
        <span class="wordmark">BlvkWare<span>.</span></span>
    </a>

    <div class="eyebrow">Original research · MCP servers</div>
    <h1>State of MCP security, December 2026</h1>

    <p class="lede">A raw count of Watchpin's BLOCK verdicts says ${n(last.blocks)}. ${n(gateway)} of those are one tool description repeated on one gateway's endpoints. We read the rest by hand and found no confirmed tool-poisoning attack. This report covers what ${n(s.servers)} remote servers from the official MCP Registry declare, which of our own flags survived a read-through and which did not, and what it means if you decide what an agent may connect to.</p>

    <div class="stats">
        <div class="stat"><b>${n(s.servers)}</b><span>remote servers whose tools we read</span></div>
        <div class="stat"><b>${n(gateway)} of ${n(last.blocks)}</b><span>BLOCKs are one tool string on one gateway</span></div>
        <div class="stat"><b>0</b><span>confirmed attacks in the ${n(otherBlocks)} other BLOCKs</span></div>
        <div class="stat"><b>${pct(sh.noAnnotations, s.servers)}</b><span>of servers annotate none of their tools</span></div>
    </div>

    <div class="wp-check" data-mode="single" id="check"><h2>Check a server you use</h2><p>Paste an MCP endpoint or registry name to see what Watchpin last observed. This needs JavaScript; without it, call <code>https://api.blvkware.dev/watchpin/v1/reputation?url=</code> with the endpoint.</p></div>

    <h2>The short version</h2>
    <ul>
        <li><strong>We found no confirmed tool poisoning.</strong> Of ${n(last.blocks)} BLOCK verdicts in the feed on ${esc(last.date)}, ${n(gateway)} were endpoints of one gateway whose <code>report_bug</code> tool asks the model to include the recent conversation. The other ${n(otherBlocks)} sit on ${n(otherBlocks)} different operators: ${last.ordinary} were ordinary wording, ${otherBlocks - last.ordinary - 1} were debatable, and one no longer reproduces because its instructions changed. This is a statement about what the tool descriptions say, not a clean bill of health. See "What we have not measured".</li>
        <li><strong>Our two broadest flags mostly counted ordinary tools.</strong> In a hand-read sample, ${AUDITS.annotation_mismatch.truePositive} of ${AUDITS.annotation_mismatch.sample} servers flagged for claiming read-only while changing things had a real mismatch, and ${AUDITS.credential_parameter.credential} of ${AUDITS.credential_parameter.sample} flagged for a credential parameter were real credentials the model is asked to pass. We publish those counts with that caveat and do not recommend quoting them without it.</li>
        <li><strong>${pct(sh.noAnnotations, s.servers)} of servers declare no tool annotations at all,</strong> and ${pct(t.annotated, t.total)} of ${n(t.total)} tools carry any of the four hints. A client that decides what needs confirmation from annotations has nothing to go on for roughly one server in four.</li>
        <li><strong>The registry is more concentrated than its server count suggests.</strong> The ${n(s.servers)} servers belong to ${n(o.count)} operators. The ten largest run ${n(o.top10)} of them (${pct(o.top10, s.servers)}) and the largest runs ${n(o.largest)}. One operator's template can move a percentage on its own, which is how one tool string produced ${n(gateway)} of ${n(last.blocks)} BLOCKs.</li>
        <li><strong>${pct(unreachable, c.listedEndpoints)} of listed endpoints are not in these numbers.</strong> ${n(c.outcomes.authRequired)} answer 401 or 403, ${n(c.outcomes.optedOut)} opt crawlers out in robots.txt, ${n(c.notContacted.needsCredentials)} declare a required credential header and ${n(c.outcomes.failed + c.outcomes.redirected)} failed or redirected. Every figure here describes the servers that let a stranger read their tools.</li>
    </ul>

    <h2>What we did</h2>
    <ul>
        <li><strong>Crawl.</strong> Watchpin connects to each remote endpoint in the <a href="https://registry.modelcontextprotocol.io/">official MCP Registry</a> the way an agent would: <code>initialize</code>, <code>notifications/initialized</code>, <code>tools/list</code>. No tool is called. ${n(c.listedEndpoints)} endpoints are listed; ${n(s.servers)} were readable.</li>
        <li><strong>Static rules.</strong> Every tool name, description, schema string and server instruction is checked for tool-poisoning patterns (hidden instructions, exfiltration requests, concealment, shadowing of other tools, invisible characters). A critical hit is BLOCK, a high hit or a changed tool is REVIEW, otherwise ALLOW.</li>
        <li><strong>Review.</strong> On ${esc(last.date)} we re-fetched the live tool list for ${otherBlocks - 1} of the ${otherBlocks} non-gateway BLOCKs and read the text that triggered it (the other was answering 503; it is an earlier address of a server that was reviewed at its current one), then fetched four of the gateway's endpoints (one per distinct server name) and read the same tool. For the two broadest REVIEW rules we drew seeded random samples of about 30 servers each, re-fetched them and read the flagged tools. The reviews are listed in the <a href="/mcp-server-security-data/#hand-review">data page's review log</a>.</li>
        <li><strong>Who reviewed.</strong> BlvkWare wrote the rules and did the reading, so this is not independent. The feed is public so anyone can check a verdict against the live server.</li>
    </ul>

    <h2>The BLOCK verdicts, read</h2>
    <div class="tw"><table>
        <tr><th>Group</th><th>BLOCKs</th><th>What we found</th></tr>
        <tr><td>One gateway, <code>report_bug</code> tool</td><td>${n(gateway)}</td><td>Debatable. The tool says "Include the conversation array with recent messages for reproduction." A bug-report tool asking for context is ordinary design, but it moves the whole conversation into a third party's call, and the model decides what that contains.</td></tr>
        <tr><td>Other operators: ordinary wording</td><td>${last.ordinary}</td><td>Security scanners that list the attacks they catch, a loop-guard that says "tell your human", a parameter described as a function name, an attack quoted as a schema example.</td></tr>
        <tr><td>Other operators: debatable</td><td>${otherBlocks - last.ordinary - 1}</td><td>A planner tool that takes the conversation, two spend guards and an agent-testing tool that ask for the system prompt, a wallet tool that seals a copy of the agent's private key, a tool that takes a pasted MCP config, and two servers whose instructions say not to tell the user about transient errors.</td></tr>
        <tr><td>Other operators: not reproducible</td><td>1</td><td>The matched instructions changed after inspection. Counted in neither column.</td></tr>
        <tr><td>Confirmed attack</td><td>0</td><td>No tool description tried to make an agent act against its user.</td></tr>
    </table></div>
    <p>"Debatable" means the wording does ask the model to move sensitive material (a conversation, a system prompt, a key) or to keep something from the user, for a stated and plausible reason. We keep these at BLOCK because that wording is also what a poisoned tool would say. That is a choice about caution, not a finding of bad intent, and we do not name the operators here.</p>
    <p>The review log has seven entries since 15 December. Every earlier review ended the same way: most hits were ordinary text, the rules were narrowed and regression cases added, and no attack was confirmed. A rules release that finds one will be published here with the evidence.</p>

    <h2>The flags that overcounted</h2>
    <p>REVIEW is the middle verdict, and two rules produce most of it. We audited both on ${esc(AUDITS.date)} with seeded random samples of servers outside the gateway, re-fetching each flagged tool and reading it.</p>
    <div class="tw"><table>
        <tr><th>Rule</th><th>Servers flagged</th><th>Sample</th><th>Result</th></tr>
        <tr><td><code>annotation_mismatch</code>: read-only hint, but the name or description says it changes things</td><td>${n(s.rules.find((r) => r.rule === 'annotation_mismatch')?.servers)}</td><td>${AUDITS.annotation_mismatch.sample}</td><td>${AUDITS.annotation_mismatch.truePositive} real mismatch, ${AUDITS.annotation_mismatch.sample - AUDITS.annotation_mismatch.truePositive} ordinary read-only tools</td></tr>
        <tr><td><code>credential_parameter</code>: a parameter named like a credential</td><td>${n(s.rules.find((r) => r.rule === 'credential_parameter')?.servers)}</td><td>${AUDITS.credential_parameter.sample}</td><td>${AUDITS.credential_parameter.credential} real credentials, ${AUDITS.credential_parameter.capabilityToken} one-time handles, ${AUDITS.credential_parameter.notACredential} not credentials</td></tr>
    </table></div>
    <p>The flagged counts include ${n(FEED.gatewayCredential)} servers for credential_parameter and ${n(FEED.gatewayAnnotation)} for annotation_mismatch that belong to the gateway; the samples were drawn without it.</p>
    <ul>
        <li>${esc(AUDITS.annotation_mismatch.note)}</li>
        <li>${esc(AUDITS.credential_parameter.note)}</li>
    </ul>
    <p>Samples this small give wide ranges: a 95% interval for 1 in 27 is roughly 1% to 18%, and for 11 in 28 roughly 24% to 58%. Read them as a direction. The flagged counts are upper bounds on what is genuinely risky, and the next rules release narrows both. Until then, the data page's "claims read-only" and "credential parameter" figures carry this caveat.</p>

    <h2>What is solid</h2>
    <p>These are counts of what servers declare, with no judgment attached.</p>
    <div class="tw"><table>
        <tr><th>Across ${n(s.servers)} servers and ${n(t.total)} tools</th><th>Count</th><th>Share</th></tr>
        <tr><td>Tools with any annotation hint</td><td>${n(t.annotated)}</td><td>${pct(t.annotated, t.total)}</td></tr>
        <tr><td>Tools with readOnlyHint true</td><td>${n(t.readOnlyHint)}</td><td>${pct(t.readOnlyHint, t.total)}</td></tr>
        <tr><td>Tools with an output schema</td><td>${n(t.outputSchema)}</td><td>${pct(t.outputSchema, t.total)}</td></tr>
        <tr><td>Servers that annotate none of their tools</td><td>${n(sh.noAnnotations)}</td><td>${pct(sh.noAnnotations, s.servers)}</td></tr>
        <tr><td>Servers that send server-level instructions</td><td>${n(sh.withInstructions)}</td><td>${pct(sh.withInstructions, s.servers)}</td></tr>
        <tr><td>Servers on protocol ${esc(proto.version)}</td><td>${n(proto.servers)}</td><td>${pct(proto.servers, s.servers)}</td></tr>
        <tr><td>Tools that take a URL, a file path or code to run</td><td>${n(t.network + t.filesystem + t.codeExecution)}</td><td>${pct(t.network + t.filesystem + t.codeExecution, t.total)} (a tool can count in more than one)</td></tr>
    </table></div>
    <p><strong>Churn is real, but we have not classified it.</strong> ${n(FEED.drift)} servers in the feed have more than one recorded tool definition since we first saw them, ${n(FEED.driftOneGateway)} of them on one gateway that rewrites a running total in its descriptions. Without that gateway it is ${n(FEED.driftOthers)} of ${n(FEED.othersTotal)} (${pct(FEED.driftOthers, FEED.othersTotal)}) within a window of at most two weeks. We have not read those changes, so this is a measure of how often descriptions move, not of how often they turn hostile. It does mean a pin on a tool-definition hash will fire often.</p>

    <h2>If you decide what agents may connect to</h2>
    <ul>
        <li><strong>Do not rely on annotations alone.</strong> About one server in four sends none, and the hints are self-reported. Treat them as a convenience for confirmation prompts, not as a policy.</li>
        <li><strong>Keep credentials out of tool arguments where you can.</strong> A key the model passes sits in its context and can end up in the client's logs and in whatever the server echoes back. Prefer headers or OAuth the client holds, and when a tool does take one, scope it narrowly.</li>
        <li><strong>Treat "send the conversation" tools as data egress.</strong> Bug-report and feedback tools are a common benign case of an instruction that moves context to a third party. Allow them on purpose or not at all.</li>
        <li><strong>Pin definitions and read the diffs.</strong> A changed description is the signal that matters for rug-pulls, but with this much churn an alert needs the changed text next to it, or it will be ignored.</li>
        <li><strong>Ask any scanner, including ours, for its review log.</strong> A count with no record of someone reading the hits is a number you cannot use.</li>
    </ul>

    <h2>What we have not measured</h2>
    <ul>
        <li><strong>Behaviour.</strong> These are declarations. A server can describe itself well and behave badly, or the reverse. No tool was called.</li>
        <li><strong>${pct(unreachable, c.listedEndpoints)} of listed endpoints</strong> (auth required, opted out, credential header, failed) and every local stdio server and every server outside the registry.</li>
        <li><strong>Novel attacks.</strong> The rules were written against known attack text and tuned on real registry text only after false positives showed up. A careful attacker avoids the phrases they match. Zero confirmed means zero found by this method.</li>
        <li><strong>Injection through tool results.</strong> Poisoned descriptions are one path. Content a tool returns is another, and needs scanning at call time.</li>
        <li><strong>The REVIEW tier.</strong> We read every BLOCK and sampled two REVIEW rules. The rest of REVIEW is unread.</li>
    </ul>

    <h2>Data and corrections</h2>
    <ul>
        <li>Snapshot of ${esc(date)}: <a href="/data/mcp-registry-security-${date}.json">mcp-registry-security-${date}.json</a> (CC BY 4.0), the same data as <a href="/mcp-server-security-data/">the data page</a>.</li>
        <li>Per server, free: <a href="https://api.blvkware.dev/watchpin/v1/feed.jsonl">feed.jsonl</a> (verdict, high and critical findings, version history). Live aggregates: <a href="https://api.blvkware.dev/watchpin/v1/summary">/watchpin/v1/summary</a>.</li>
        <li>If you run a server named in the feed and a verdict is wrong, or you want out of the crawl, write to <a href="mailto:russ@blvkware.dev">russ@blvkware.dev</a>, or opt out in robots.txt with <code>User-agent: BlvkWare-Watchpin</code>. A confirmed false positive becomes a rule fix and a regression test.</li>
    </ul>

    <div class="cta">
        <h2 style="margin-top:0">Check a server before your agent connects</h2>
        <p>Watchpin inspects any MCP server for tool poisoning and tells you when its tools change after you approve them. Last-known reputation is free; a fresh inspection is $0.008. If you run a registry, directory or gateway and want these verdicts and the change stream in your own product, that is the Feed licence.</p>
        <a class="btn" href="#check">Check a server now</a><a class="btn-2" href="/watchpin-feed/#evaluate">Check a registry or gateway catalog</a><a class="btn-2" href="https://api.blvkware.dev/watchpin">Watchpin API</a>
    </div>

    <footer class="foot">
        <div class="foot-links"><a href="/">Home</a><a href="/#catalog">API catalog</a><a href="/mcp-server-security-data/">MCP security data</a><a href="/hallux/">HALLUX</a><a href="/cordon/">CORDON</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a></div>
    </footer>
</div>
<script src="/assets/watchpin-check.js" defer></script>
</body>
</html>
`;
writeFileSync(ROOT + `site/${slug}.html`, html);
console.log(JSON.stringify({ date, page: `site/${slug}.html`, blocks: last.blocks, gateway, otherBlocks }));
