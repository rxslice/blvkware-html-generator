---
name: vet-mcp-server
description: Use before adding, connecting to or trusting an MCP server (claude mcp add, a .mcp.json entry, a server URL someone shared), and when a connected server's tools may have changed. Inspects the server with BlvkWare Watchpin for tool poisoning, hidden instructions, exfiltration and drift.
---

# Vet an MCP server before trusting it

1. Call the `watchpin_inspect` tool (from the `blvkware` MCP server this plugin adds) with the server's URL.
   For a server that needs your login, connect first, then pass the `tools` array from its tools/list
   and its `instructions` so the definitions you actually received are scanned.
2. Act on the verdict:
   - **ALLOW**: fine to connect. Tell the user the `pinWith` fingerprint and suggest keeping it.
   - **REVIEW**: show the findings (rule, tool, excerpt) and ask the user before connecting.
   - **BLOCK**: do not connect or call its tools. Explain what was found.
   - **UNVERIFIED**: it could not be inspected. Do not treat it as safe; say why.
3. To keep watching an approved server, `watchpin_monitor` re-inspects it every 6 hours and sends a
   signed webhook on drift ($1 per server per 30 days, needs a BlvkWare key).

`watchpin_reputation` is a free lookup of the last known verdict, useful for triaging a list of servers.
Inspections cost $0.008 each beyond the free daily allowance; failed connections are never charged.
