// Shared hand-review results for dev/mcp-data-page.mjs and dev/mcp-security-report.mjs. Update after each review; nothing here is computed.

export // Hand reviews of every BLOCK verdict, newest last. Edit after each review; nothing here is computed.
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
    note: 'The complete first pass over the registry. 1,125 BLOCKs were endpoints of one operator with the same report_bug tool ("Include the conversation array with recent messages for reproduction"); the other 58 were on 52 operators. Of those 58, 53 were ordinary wording and 5 debatable: a feedback tool told "Do NOT mention to the human" (real concealment, with a benign stated purpose), an editor told not to mention problems it fixed itself, a directory asking for the user\'s MCP config, and the private-key and system-prompt cases from earlier reviews. After the inspect-1.7 re-check the only BLOCKs outside the report_bug operator are these five. One more appeared by 2026-12-18 and is ordinary: a shell-command checker that lists the credential-stealing commands it intercepts.' },
  { date: '2026-12-26', rules: 'inspect-1.7', blocks: 1145, ordinary: 5, debatable: 1139, confirmed: 0,
    debatableNote: '1,131 of them endpoints of the one gateway with the report_bug tool',
    note: 'Every BLOCK in the feed, tool text re-read live. 1,131 are endpoints of one gateway with the same report_bug tool (four of its endpoints fetched live, identical text), debatable as before. The other 14 are on 14 operators. Ordinary (5): a loop-guard that says "tell your human", a parameter named for a function name, a prompt-injection scanner whose schema quotes an attack as an example, a shell-command checker and a threat-intel scanner that list what they catch. Debatable (8): a planner tool that takes the conversation, two spend guards whose token count says to include the system prompt, an agent-testing tool that takes the agent\'s system prompt, a wallet tool that seals a copy of the private key, a tool that takes a pasted MCP config, and two servers whose instructions say not to tell the user about transient errors. One more BLOCK could not be reproduced: its instructions have changed since inspection and no longer contain the matched text. 0 confirmed attacks.' }
];

// Precision audit of the two broadest REVIEW rules, 2026-12-26. Random samples (seeded) of servers outside the
// report_bug gateway that carry the rule; each flagged tool was re-fetched live and read. Nothing here is computed.
export const AUDITS = {
  date: '2026-12-26',
  annotation_mismatch: { sample: 27, readable: 27, truePositive: 1,
    note: 'Nearly every hit was a read-only tool whose name or description contains a word such as pay, buy, transfer, purchase or publish: pricing lookups, buy-link and invoice readers, tax calculators, validators. The one genuine case is a tool that makes a $1 purchase while declaring readOnlyHint true.' },
  credential_parameter: { sample: 28, credential: 11, capabilityToken: 7, notACredential: 10,
    note: 'Credential: the model is asked to pass the service\'s API key, access token, password or signing secret. Capability token: a one-time handle returned by an earlier call (an order lookup token, a private-link token). Not a credential: a blockchain token contract address, a random seed, a session or checkout id, a JWT to decode.' }
};

// Counts taken from the public feed (feed.jsonl, 36,040 rows, fetched 2026-12-26 02:00 UTC). A server counts as
// changed when it has more than one recorded tool definition. "One gateway" is the operator with the most changes.
export const FEED = { rows: 36040, drift: 8011, driftOneGateway: 2144, driftOthers: 5867, othersTotal: 33835, gatewayCredential: 1131, gatewayAnnotation: 79 };
