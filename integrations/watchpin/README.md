# Watchpin gateway previews

Run an offline comparison on one public upstream per route. These independent examples do not imply vendor endorsement. No gateway request body, header, token or user identity is sent to Watchpin. The refresh script sends the configured endpoint to the public reputation API. Use only an already public URL with no identifying or secret components. Never derive that URL from an inbound request.

## Prepare the route

1. Review the public tools and save the approved 64-character fingerprint with the endpoint, reviewer and date in your own configuration repository. The approved value must come from your review. Never automatically overwrite it from the latest result.
2. Use Node 22.18+ and run `node snapshot.mjs "$PUBLIC_MCP_URL" "$APPROVED_FINGERPRINT"`. The JSON contains approved, observed and inspected (Unix seconds). Keep separate configs for each endpoint. Validate the URL-to-route mapping before deployment.
3. Refresh off the request path at least daily through your configuration pipeline. On error, alert the operator and retain the previous timestamp. A snapshot older than seven days or from the future becomes unknown. Unknown or changed warrants review. A match says nothing about runtime behavior. These previews leave requests untouched and never grant or deny access.

### Kong Gateway (self-managed with custom Lua plugins)

Copy kong/plugins/watchpin into your Lua package path on every node. Add watchpin to the existing plugin list, preserving bundled and custom plugins. Reload staging first. On the selected Route add a plugin named watchpin with the snapshot JSON as its config. Inspect kong.ctx.shared.watchpin in subsequent plugins or check notice logs for changed and unknown. To roll back, remove the Route plugin before removing it from the installed set. [Kong reference](https://developer.konghq.com/custom-plugins/handler.lua/).

### Zuplo

Copy zuplo/watchpin.ts to modules/watchpin.ts. In config/policies.json add the following policy, replacing the entire options object with the generated snapshot before deployment. Attach watchpin to the specific route's inbound policies after authentication. Review info logs for changed and unknown. Roll back by detaching the policy before deleting its definition and module. [Zuplo policy docs](https://zuplo.com/docs/policies/custom-code-inbound).

```json
{"name":"watchpin","policyType":"custom-code-inbound","handler":{"export":"default","module":"$import(./modules/watchpin)","options":{}}}
```

### Verification and licence

From this folder run `node --experimental-strip-types test.mjs` and `lua test.lua`. Fixtures exercise the handlers, not deployed gateways. In staging verify fresh match, changed fingerprint, expired snapshot, malformed config and refresh failure. Confirm existing authorization and request handling remain intact. Remove the plugin or policy to disable it.

BlvkWare permits use, modification and redistribution of the adapter and test source files in this folder with attribution to BlvkWare, provided as-is without warranty. No data, marks or resale rights are granted by this code permission. See [Watchpin licensing](https://blvkware.dev/watchpin-feed/#procurement) for customer-facing use and [research](research/) for aggregate licensing.

## Classify a production event page

Run `curl -fsS 'https://api.blvkware.dev/watchpin/v1/events?after=0&limit=100' | node classify.mjs` for a delayed sample. Early backfill often lacks comparison evidence. Use your stored cursor for subsequent pages. Save next only after successful processing. The output includes IDs, classification totals and pagination metadata without tool text or URLs. For an in-process integration import classify from ./classify.mjs and pass each event object. Run `node test-classify.mjs` for fixtures.

- first_seen is discovery. Treat incomplete or backfilled change evidence as unknown.
- definition_changed means the observed tool fingerprint changed while the inspection rules version held fixed. Verify who made the change separately.
- rules_changed means the inspection version moved with a stable tool fingerprint. Other inputs may also have changed.
- mixed means both moved. Re-score both retained versions with the same rules before assigning cause.
- unexplained means neither measured value changed. Review server instructions and inspection context. Do not assume an attack.

Use this classifier in preference to interpreting a legacy cause field as proof of authorship. Rule versions here refer to inspection rules, distinct from the severity grading version.
