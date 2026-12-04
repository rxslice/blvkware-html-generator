# CORDON JavaScript integration

## Agent-platform policy adapter

Use this at the boundary between an untrusted tool response and the agent's context. Configure it in trusted host code, never from a tool result:

```js
import { createCordonClient, createToolResultGuard } from './cordon.mjs';
const guard = createToolResultGuard({
  client: createCordonClient({ apiKey: process.env.BLVKWARE_API_KEY }),
  maxAgeMs: 300_000,
  futureSkewMs: 30_000
});
const decision = await guard(toolResult);
if (decision.decision === 'allow') {
  // Feed only this verified text into the agent as untrusted data.
  agentContext.addToolText(decision.text); // replace with your host's API
} else {
  // Host-owned review/block handling. Do not forward the original toolResult.
  reviewQueue.record(decision); // replace with your host's API
}
```

The context/review calls above are integration placeholders, not a claimed platform SDK. The guard returns `allow`, `review`, or `block`; only `allow` includes text. It verifies both receipt hashes and the signature, enforces a five-minute age window by default, and requires a clean verdict with zero signed risk. Review/block responses retain signed evidence when available but omit raw content. Transport errors, payment-required responses, invalid signatures, and stale/future receipts block. Unsupported inputs fail before a network call. Each valid invocation performs one scan and a trusted key lookup; there is no automatic scan retry or cross-tenant result cache.

This is an inspection policy, not a guarantee of safety or permission to execute instructions. Flattening loses JSON structure; applications that require an object must design their own reviewed reconstruction path. Binary content and encoded payloads are outside this adapter's inspection coverage. Deploy in a measured shadow pilot first to establish latency and review burden; do not represent a local integration as external platform adoption.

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

MCP hosts can use `https://cordon.blvkware.dev/mcp` with `cordon_scan_tool_result`, passing `{result: toolResult}` directly. REST clients can POST the same body to `/v1/scan-tool-result`. Both use exactly the published `toolResultText` representation and text pricing, with 400,000-character, 10,000-node, and depth-32 limits checked before billing. The receipt authenticates that inspected text, not JSON structure or the original provider. The returned `sanitized` field is text, not a cleaned object. For strings/HTML use `cordon_scan`; for URL retrieval use `cordon_read`.

Repeated calls consume quota/credits even for identical input. The MCP tools advertise `idempotentHint: false`; reconcile ambiguous paid outcomes before retrying.

## LangChain adapter

[Download the tested LangChain 1.6.10 adapter](/assets/cordon-langchain-pilot-46b4d43af16b.zip). The archive includes the client, adapter, locked dependencies, tests and license. Extract it, run `npm ci --ignore-scripts` and `npm test` inside `sdk/langchain`, then follow its README. A complete local createAgent tool loop is tested with a model fixture; no external platform adoption or paid inference is implied. Text-only ToolMessages are supported. Commands, images and other modalities are withheld.
