# BlvkWare MCP firewall

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/rxslice/blvkware-html-generator/tree/main/firewall)

A Cloudflare Worker that runs on your own account between your agents and the MCP servers they use.
Agents connect to `https://<your-worker>/s/<name>` instead of the upstream URL. The firewall:

- **pins tool definitions and server instructions**. A new or changed tool is hidden and cannot be called until you approve it (the rug-pull defence),
- **verifies install commands** (`pip install`, `npm i`, ...) with HALLUX before the upstream sees them,
- **scans tool results, resources and prompts** with CORDON for prompt injection before the agent sees them,
- drops server-initiated requests (sampling, elicitation) and keeps an audit log in D1.

Full description, limits and pricing: https://blvkware.dev/mcp-firewall/

## Setup (about two minutes)

1. Press the button. Cloudflare copies this folder to your Git account, creates the D1 database and deploys.
2. On the form, set the secrets: `FIREWALL_TOKEN` and `ADMIN_TOKEN` (long random strings) and `BLVKWARE_API_KEY`.
   Edit `UPSTREAMS` in `wrangler.toml` to your MCP servers, for example `{"github":"https://api.githubcopilot.com/mcp/"}`.
   If an upstream needs a credential, add a secret `UPSTREAM_AUTH_GITHUB` holding the full `Authorization` header value.
3. Point an agent at it:
   ```sh
   claude mcp add --transport http github https://<your-worker>.workers.dev/s/github --header "Authorization: Bearer $FIREWALL_TOKEN"
   ```
4. Turn on enforcement ($49 per 30 days, included in the Team and Feed plans). Buy credits at https://api.blvkware.dev/buy
   (the "MCP audit balance" pack is exactly one licence), then:
   ```sh
   curl -X POST https://api.blvkware.dev/firewall/v1/licence -H "Authorization: Bearer $BLVKWARE_API_KEY"
   ```
   Until then the firewall runs in **monitor mode**: it pins, scans and logs everything and blocks nothing, so you can
   watch your own traffic first. It renews from the key's credits every 30 days; `DELETE` the same URL to stop renewing.
   If the licence lapses the firewall falls back to monitor mode; your agents are never cut off.

## Operating it

```sh
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://<worker>/admin/status
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://<worker>/admin/pending     # approved vs proposed definition side by side
curl -H "Authorization: Bearer $ADMIN_TOKEN" -d '{"server":"github","tools":["create_issue"]}' https://<worker>/admin/approve
curl -H "Authorization: Bearer $ADMIN_TOKEN" "https://<worker>/admin/events?kind=tool_changed"
```

First contact with a server is trust-on-first-use, gated by a Watchpin inspection: a clean verdict pins the tools,
anything else holds them. After that a changed definition is always held, even when the new text looks clean.

Settings (`[vars]` in `wrangler.toml`): `FIREWALL_MODE`, `NEW_TOOLS`, `ON_CHANGE`, `SUSPICIOUS`, `ON_SCAN_ERROR`,
`INSTALL_REVIEW`, `ALLOW_SERVER_REQUESTS`, `RETENTION_DAYS`. Each is described in https://blvkware.dev/mcp-firewall/.

## Limits

It sees what crosses the proxy; only `tools/list` and `initialize` are pinned (not prompt or resource lists). Results are buffered
(8 MB) so partial streaming is not supported, and the server-initiated GET stream is refused. CORDON and Watchpin are
heuristics plus a classifier, not a guarantee. Upstreams must be https; redirects are refused. Legacy HTTP+SSE transport is not supported.

Source: BlvkWare, Business Source License 1.1 (https://blvkware.dev/legal/bsl-1.1/). Generated from the `hallux` repository;
changes made here are yours, upstream fixes arrive as new versions of this folder.
