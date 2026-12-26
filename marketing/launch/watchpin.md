# Launch copy: Watchpin

For developers and platform teams who run or list MCP servers. The hook is a published crawl of what remote MCP
servers tell an agent before any tool is called, with the method, the limits and the false positives on the page.

Numbers: the percentages are from the 2026-12-19 snapshot on the data page (31,684 servers). Live counts at the
time of writing (2026-12-26, `/watchpin/v1/summary`) are 35,905 servers from 23,588 operators. Re-check both before
posting. Never cite BLOCK totals in public copy until the hand review has narrowed them (1,125 of 1,144 BLOCKs
are one operator's report_bug endpoints; the review table on the page explains).

Links: `https://blvkware.dev/mcp-server-security-data/` · Feed licence `https://blvkware.dev/watchpin-feed/` ·
live summary `https://api.blvkware.dev/watchpin/v1/summary` · registry lookup
`https://api.blvkware.dev/watchpin/v1/registry?name=<listing>`

---

## Show HN

Post on a weekday morning, US Eastern. Stay in the thread for two hours.

```post name="Watchpin HN title" limit=80
Show HN: Watchpin, what 35k MCP servers tell your agent before any tool call
```

```post name="Watchpin HN url" limit=200
https://blvkware.dev/mcp-server-security-data/
```

```post name="Watchpin HN first comment" limit=5000
Hi HN. An agent decides what to call and what to confirm from what an MCP server declares about its tools: names, descriptions, annotations, parameters, and server-level instructions. I wanted to know what those declarations look like across the whole official MCP Registry, so I built a crawler and published the results.

Watchpin sends initialize, notifications/initialized and tools/list to each remote server in the registry, as BlvkWare-Watchpin/1.0. It never calls a tool. It honours robots.txt (a lot of operators opt out), re-reads each server weekly and keeps the version history. It now covers 35,905 servers from 23,588 operators. The percentages below are from the 2026-12-19 snapshot of 31,684 servers.

- Half the contacted endpoints (50.6%) let any client read their tools; 23.7% answered 401 or 403 and 18.6% opt out in robots.txt.
- 25.2% of servers declare no tool annotations at all.
- Of tools whose name or description says they delete, send, pay, write or execute, 47.7% say so in annotations, and 3,873 on 2,278 servers claim readOnlyHint true.
- 10.8% of servers ask the model to pass a credential (password, API key, token) as a tool argument, so it goes through the model's context and the client's logs.
- 75.3% also send server-level instructions that the client adds to the model's context before any tool is called.

Please read the limits before the numbers. One endpoint is one server, and the largest operator runs 2,365 servers, so one template can move a percentage. The "side effect" count is a heuristic on names and descriptions. A rule match is a static reading of tool text, not a finding of intent, and I have not found a confirmed attack. I hand-reviewed the verdicts in batches and published each review, including the false positives that became regression tests, and the page says which verdicts have not been read yet. It measures declarations, not behaviour.

Free to try: the aggregates and a per-server lookup need no key.

    curl https://api.blvkware.dev/watchpin/v1/summary
    curl 'https://api.blvkware.dev/watchpin/v1/registry?name=<a listing name>'

The dataset (CC BY 4.0) and the per-server feed are on the page. If you run a registry, gateway or scanner, there is a paid licence for the live stream and full tool definitions; I would also like to hear what you would want from it. The sharpest feedback would be a server where the rules are wrong.
```

---

## Reddit (r/mcp first; read the current rules, and post as yourself)

```post name="Watchpin Reddit title" limit=300
I crawled every remote server in the official MCP Registry and published what they tell an agent (25% declare no tool annotations, 11% ask the model for a credential)
```

```post name="Watchpin Reddit body" limit=40000
I built Watchpin, a crawler that connects to remote MCP servers the way an agent would, reads the tool list and never calls a tool. It honours robots.txt, re-reads each server weekly and keeps version history. It now covers 35,905 servers from 23,588 operators; the percentages below are from the 2026-12-19 snapshot of 31,684 servers.

What the servers declare:

- 25.2% of servers annotate none of their tools (readOnlyHint, destructiveHint and so on), so a client that relies on those hints to decide what needs confirmation has little to go on.
- Of tools that plainly delete, send, pay, write or execute, 47.7% say so in annotations, and 3,873 tools on 2,278 servers claim readOnlyHint true.
- 10.8% of servers have a tool that takes a password, API key or token as an argument, which passes through the model's context and the client's logs.
- 75.3% send server-level instructions that the client adds to the model's context before any tool is called.
- About half of contacted endpoints let anyone read their tools; 23.7% need auth and 18.6% opt out via robots.txt.

Caveats: one operator runs 2,365 endpoints, so templates skew shares. The side-effect count is a heuristic. Poisoning rules are static and a match is not a finding of intent; I have found no confirmed attack, and I published every hand review including the false positives. This measures what servers declare, not how they behave.

Data (CC BY 4.0), method and limits: https://blvkware.dev/mcp-server-security-data/
Free summary and per-server lookup, no key: https://api.blvkware.dev/watchpin/v1/summary

If you run a server and think a rule is wrong about it, tell me and I will fix the rule.
```

---

## Directories

Watchpin is a REST API and data feed, not an MCP server, so it has no MCP directory listing. The MCP
listings are HALLUX (`dev.blvkware/hallux`) and CORDON (`dev.blvkware/cordon`) in the official registry, both
picked up by Glama. Smithery no longer accepts listings (shut down its accounts on 2026-10-31). mcp.so now
charges for listings.
