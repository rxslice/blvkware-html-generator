# BlvkWare MCP Registry release

The official registry listing names are `dev.blvkware/cordon` and
`dev.blvkware/hallux`. Publish later versions under those same names so
existing integrations keep working. The JSON manifests point to the unchanged
production Streamable HTTP endpoints; updating a listing does not deploy a Worker.

1. From the website checkout run `node dev/check-live-apis.mjs`. Match both
   manifest versions and remotes to `docs/.well-known/mcp/server-cards.json`
   and the live MCP initialize response.
2. Validate each manifest with the official CLI:
   `mcp-publisher validate ops/mcp-registry/cordon/server.json` and the same
   command with `hallux`. Use the existing BlvkWare domain publisher via
   [HTTP domain verification](https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/authentication.mdx).
   Never commit or copy the private key into a message. Do not rotate the
   domain verification key just to publish metadata.
3. With explicit release approval, publish each manifest with
   `mcp-publisher publish PATH_TO_SERVER_JSON`. Confirm both are active,
   latest, and still connect at the original endpoint with
   `python dev/check-agent-discovery.py`.

## Discovery acceptance check

Cloudflare's native Search for Agents and Markdown for Agents are already in
use on blvkware.dev. From the checkout run `python dev/check-agent-discovery.py`
before release and again after Cloudflare indexes the new pages. The test uses
eight unbranded task queries and scores the intended product page against
the first three unique results. It also checks the registry for version and
endpoint consistency. Run with `--gate` to require all eight top-three hits
and both current listings. Report the small test set as a benchmark, not a
guarantee that all agents or search engines will choose the APIs.

Baseline on December 7, 2026: 1/8 top-three product pages. Both official
registry listings were active at 1.1.0; their endpoints matched the live
1.3.0 CORDON and 1.2.0 HALLUX services.

If the index still misses after recrawling, inspect indexed URLs and published
chunks in Cloudflare before tuning. Confirm hybrid search and that the
canonical product pages are indexed. Compare versioned assets and retired
pages against the current product docs. Try one setting change at a time on
the same queries; verify account usage and approve any new cost before
enabling paid search features. No additional public search endpoint or broader
crawler access is needed for this test.
