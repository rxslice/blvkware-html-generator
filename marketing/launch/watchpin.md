# Launch copy: Watchpin

For developers and platform teams who run or list MCP servers. The hook is a published crawl of what remote MCP
servers tell an agent before any tool is called, with the method, the limits and the false positives on the page.

Numbers: all from the State of MCP security report (2026-12-26: 35,909 servers, 23,592 operators, 425,581 tools).
Re-check against the report and `/watchpin/v1/summary` before posting. Never cite BLOCK totals in public copy until the hand review has narrowed them (1,125 of 1,144 BLOCKs
are one operator's report_bug endpoints; the review table on the page explains).

Do NOT quote the old data-page figures "10.8% ask for a credential" or "47.7% of side-effect tools say so": the
2026-12-26 hand audit found `credential_parameter` right in 11 of 28 sampled servers and `annotation_mismatch` right in
1 of 27. Quote only the declared counts the report calls solid.

Links: report `https://blvkware.dev/state-of-mcp-security/` · data and method `https://blvkware.dev/mcp-server-security-data/` · Feed licence `https://blvkware.dev/watchpin-feed/` ·
live summary `https://api.blvkware.dev/watchpin/v1/summary` · registry lookup
`https://api.blvkware.dev/watchpin/v1/registry?name=<listing>`

---

## Show HN

Post on a weekday morning, US Eastern. Stay in the thread for two hours.

```post name="Watchpin HN title" limit=80
Show HN: Watchpin, what 35k MCP servers tell your agent before any tool call
```

```post name="Watchpin HN url" limit=200
https://blvkware.dev/state-of-mcp-security/
```

```post name="Watchpin HN first comment" limit=5000
Hi HN. An agent decides what to call and what to confirm from what an MCP server declares about its tools: names, descriptions, annotations, parameters and server-level instructions. I wanted to know what those declarations look like across the official MCP Registry, so I built a crawler and published the results, including where my own rules were wrong.

Watchpin sends initialize, notifications/initialized and tools/list to each remote server in the registry, as BlvkWare-Watchpin/1.0. It never calls a tool. It honours robots.txt (a lot of operators opt out), re-reads each server weekly and keeps version history. 76,842 endpoints are listed and 35,909 were readable, from 23,592 operators, 425,581 tools in all.

What servers declare, with no judgment attached:

- 24.5% of servers annotate none of their tools (readOnlyHint, destructiveHint and so on), and 69.2% of tools carry any hint. A client that decides what needs confirmation from annotations has nothing to go on for roughly one server in four.
- 75.4% send server-level instructions that the client adds to the model's context before any tool is called.
- 53.3% of listed endpoints are not in these numbers: 16,218 answer 401 or 403, 12,375 opt out in robots.txt, 6,820 need a credential header, 4,907 failed.
- Tool definitions move: 17.3% of servers have more than one recorded definition within at most two weeks, once one gateway that rewrites a running total in its descriptions is set aside. I have not classified those changes, so it measures how often descriptions move, not how often they turn hostile.

The part I would most like you to look at is the review. My two broadest static rules mostly flagged ordinary tools. In a hand-read random sample, the "claims read-only but changes things" rule was right for 1 of 27 servers, and the "credential parameter" rule was right for 11 of 28. I say so on the page and I do not recommend quoting the raw flag counts. I also read the servers with the strictest verdict by hand and found no confirmed tool-poisoning attack; most hits were ordinary wording, a few were debatable (tools that ask the model to include the conversation or the system prompt), and every ordinary case became a regression test.

Limits: BlvkWare wrote the rules and did the reading, so this is not independent. One operator runs 2,365 servers, so one template can move a percentage. It measures declarations, not behaviour, and a clean read is not a clean bill of health.

Free to try, no key:

    curl https://api.blvkware.dev/watchpin/v1/summary
    curl 'https://api.blvkware.dev/watchpin/v1/registry?name=<a listing name>'

The method, review log and dataset (CC BY 4.0) are at https://blvkware.dev/mcp-server-security-data/. If you run a registry, gateway or scanner there is a paid licence for the live feed and full tool definitions, and I would like to hear what you would want from it. The most useful reply would be a server where a rule is wrong.
```

---

## Reddit (r/mcp first; read the current rules, and post as yourself)

```post name="Watchpin Reddit title" limit=300
I crawled the official MCP Registry (35,909 readable remote servers) and published what they declare, and where my own flags were wrong
```

```post name="Watchpin Reddit body" limit=40000
I built Watchpin, a crawler that connects to remote MCP servers the way an agent would, reads the tool list and never calls a tool. It honours robots.txt, re-reads each server weekly and keeps version history. 76,842 endpoints are listed; 35,909 were readable, from 23,592 operators.

What the servers declare:

- 24.5% of servers annotate none of their tools (readOnlyHint, destructiveHint and so on). 69.2% of 425,581 tools carry any hint, so a client that relies on hints to decide what needs confirmation has nothing to go on for about one server in four.
- 75.4% send server-level instructions that the client adds to the model's context before any tool is called.
- More than half of listed endpoints are not in the numbers: 16,218 need auth, 12,375 opt out via robots.txt, 6,820 need a credential header, 4,907 failed.
- Tool definitions change often: 17.3% of servers have more than one recorded definition within two weeks (excluding one gateway that rewrites its own descriptions). I have not classified those changes.

The honest part: my two broadest static rules mostly flagged ordinary tools. In a hand-read random sample, the "read-only hint but the description says it changes things" rule was right for 1 of 27, and the "credential parameter" rule for 11 of 28. I read the servers with the strictest verdict by hand and found no confirmed tool-poisoning attack; a few were debatable, such as tools that ask the model to include the whole conversation or the system prompt. BlvkWare wrote the rules and did the reading, so it is not independent. This measures what servers declare, not how they behave.

Report, review log and data (CC BY 4.0): https://blvkware.dev/state-of-mcp-security/
Free summary and per-server lookup, no key: https://api.blvkware.dev/watchpin/v1/summary

If you run a server and think a rule is wrong about it, tell me and I will fix the rule.
```

---
## Directories

Watchpin is a REST API and data feed, not an MCP server, so it has no MCP directory listing. The MCP
listings are HALLUX (`dev.blvkware/hallux`) and CORDON (`dev.blvkware/cordon`) in the official registry, both
picked up by Glama. Smithery no longer accepts listings (shut down its accounts on 2026-10-31). mcp.so now
charges for listings.
