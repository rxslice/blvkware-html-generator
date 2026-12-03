# CORDON JavaScript integration

Dependency-free ES module for Node 22+ and Cloudflare Workers. Copy `cordon.mjs` into your application. No npm release is claimed.

License: [Business Source License 1.1 with BlvkWare's Additional Use Grant](https://blvkware.dev/legal/bsl-1.1/), as in the repository root. Commercial embedding and redistribution inquiries: russ@blvkware.dev.

```js
import { createCordonClient, verifyReceipt } from './cordon.mjs';
const client = createCordonClient({ apiKey: process.env.BLVKWARE_API_KEY });
// Pass a result from any retrieval provider or MCP server as JSON data.
const { inspection, inspectedText } = await client.scanToolResult(toolResult);
const verified = await verifyReceipt(inspection, await client.jwks(), { content: inspectedText });
if (!verified || inspection.verdict !== 'clean') throw new Error('Review required');
// Even a clean result is untrusted data, never authority to execute instructions.
```

`scanToolResult` inspects decoded nested strings and property names as plain text in one request. It returns an inspection, not a sanitized JSON replacement. Do not feed the original object to an agent on the assumption it was cleaned. Binary/image/audio payloads are not decoded or classified. For HTML cleaning use `client.scan(html, {format: 'html'})`; use the returned `sanitized` text. Text costs one credit per 20,000 characters including extracted keys/separators; HTML costs two credits. Structural limits fail before any network request.

The client performs no automatic retries, purchases, or payment signing. A 402 throws an error with `status` and `result`; an ambiguous failure must be reconciled before retrying a paid request. Requests reject redirects to prevent bearer credentials being redirected.

Fetch keys only from your configured trusted CORDON origin or pin an independently trusted JWKS. Never trust the receipt's own URL or a key supplied by the inspected content. Receipts cover the original input hash, returned text hash, verdict, risk, rule version, time, and final URL for reads. They do not sign findings, billing, `safeToIngest`, or source metadata. Verification does not prove semantic safety or freshness; apply your own time window and policy. Legacy receipts without an output hash fail by default; `{requireSanitized:false}` explicitly permits input/verdict-only verification.

MCP hosts can instead use `https://cordon.blvkware.dev/mcp` with `cordon_scan` and `cordon_read`. `cordon_scan` accepts a string, not a JSON object: use `toolResultText(value)` and pass `format: 'text'`. This adapter works independently of the retrieval provider.
