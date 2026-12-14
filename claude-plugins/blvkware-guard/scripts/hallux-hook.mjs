#!/usr/bin/env node
// Copyright 2026 BlvkWare. Business Source License 1.1, including Additional Use Grant.
// License: https://blvkware.dev/legal/bsl-1.1/
//
// Claude Code PreToolUse hook: before a Bash command that installs packages runs, HALLUX checks
// every package name it contains. Hallucinated or squatted names are denied with the reason shown
// to Claude; names needing review make Claude Code ask you. Everything else gets no decision from
// this hook, so your normal permission rules apply unchanged.
//
// Install (dependency-free, Node 18+):
//   curl -fsSo ~/.claude/hooks/blvkware-hallux.mjs https://api.blvkware.dev/sdk/claude-code-hook.mjs
// then add to ~/.claude/settings.json (or .claude/settings.json in a project):
//   {"hooks":{"PreToolUse":[{"matcher":"Bash","hooks":[{"type":"command","command":"node ~/.claude/hooks/blvkware-hallux.mjs","timeout":20}]}]}}
//
// Free: 500 package names/day per address, no key. More: set BLVKWARE_API_KEY (https://api.blvkware.dev/buy).
// Network or API errors never block your command: the hook prints a notice to stderr and steps aside.
// Set BLVKWARE_ON_ERROR=ask to be asked instead.

const INSTALL = /\b(npm|pnpm|yarn|bun|npx|bunx|pip3?|pipx|uv|poetry|cargo|go|gem|bundle|composer|dotnet|nuget|mix|dart|flutter|docker|podman)\b/;
const BASE = (process.env.BLVKWARE_API_URL || 'https://api.blvkware.dev').replace(/\/+$/, '');

function out(decision, reason) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } }));
  process.exit(0);
}
function stepAside(note) {
  if (process.env.BLVKWARE_ON_ERROR === 'ask') out('ask', `BlvkWare HALLUX could not verify the packages in this command (${note}).`);
  process.stderr.write(`blvkware-hallux: not verified (${note}); command left to your normal permissions.\n`);
  process.exit(0);
}

let raw = '';
for await (const chunk of process.stdin) raw += chunk;
let input;
try { input = JSON.parse(raw); } catch { process.exit(0); }
const command = input?.tool_name === 'Bash' ? input.tool_input?.command : null;
if (typeof command !== 'string' || !INSTALL.test(command)) process.exit(0);

let res, body;
try {
  res = await fetch(BASE + '/v1/check/command', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { 'content-type': 'application/json', 'user-agent': 'blvkware-claude-code-hook/1.0', ...(process.env.BLVKWARE_API_KEY ? { authorization: `Bearer ${process.env.BLVKWARE_API_KEY}` } : {}) },
    body: JSON.stringify({ command: command.slice(0, 4000) })
  });
  body = await res.json();
} catch (e) { stepAside(String(e?.name === 'TimeoutError' ? 'timeout' : e?.message || e)); }

if (res.status === 402) stepAside('free daily allowance used; set BLVKWARE_API_KEY from https://api.blvkware.dev/buy');
if (res.status !== 200) stepAside(body?.error || `HTTP ${res.status}`);
if (body.decision === 'NO_IDENTIFIERS' || body.decision === 'ALLOW') process.exit(0);

// A package that exists but whose exact version string is not in the registry is never a block:
// registries normalize versions (pip resolves 2.31 to 2.31.0), so it is at most a review.
const versionOnly = (r) => r.verdict === 'absent' && r.evidence?.versionStatus === 'not_found';
const flagged = (body.results || []).filter((r) => r.recommendation && r.recommendation !== 'proceed');
const lines = flagged.slice(0, 8).map((r) => {
  if (versionOnly(r)) return `- ${r.namespace} ${r.value}: exists, but version ${r.version} was not found as written (latest ${r.evidence?.latestVersion ?? 'unknown'}); check the pin`;
  const successor = r.successor || r.evidence?.successor;
  const near = r.evidence?.nearestExisting || r.nearestExisting;
  const hint = successor ? `; use ${successor}` : near?.length ? `; did you mean ${near.slice(0, 3).join(', ')}?` : '';
  return `- ${r.namespace} ${r.value}: ${r.verdict} (${r.recommendation}${hint})`;
}).join('\n');

if (body.decision === 'BLOCK' && flagged.length && flagged.every(versionOnly)) out('ask', `BlvkWare HALLUX: check the version pins before installing:\n${lines}`);
if (body.decision === 'BLOCK') out('deny', `BlvkWare HALLUX blocked this install. These packages do not exist or are squats of names AI models invent:\n${lines}\nDo not retry with the same names. Find the correct package name, or ask the user.`);
if (body.decision === 'REVIEW') out('ask', `BlvkWare HALLUX: review before installing:\n${lines}`);
stepAside(`decision ${body.decision}`);
