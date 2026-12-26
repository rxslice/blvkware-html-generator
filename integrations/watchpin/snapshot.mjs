// Node 22+. Run off the request path with a public, non-secret MCP endpoint.
export async function snapshot(endpoint, approved, get = fetch) {
  const url = new URL(endpoint);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      !/^[a-f0-9]{64}$/.test(approved)) throw Error("Expected a public HTTPS URL and reviewed fingerprint");
  const api = new URL("https://api.blvkware.dev/watchpin/v1/reputation");
  api.searchParams.set("url",url.href);
  const r = await get(api, {redirect:"error", signal:AbortSignal.timeout(8000)});
  if (!r.ok) throw Error("Reputation lookup returned " + r.status);
  const data = await r.json();
  const observed = Date.parse(data.lastInspected);
  if (!data.known || data.endpoint !== url.href || !Number.isFinite(observed) ||
      observed > Date.now() || !/^[a-f0-9]{64}$/.test(data.fingerprint)) throw Error("Missing or mismatched observation");
  return {approved, observed:data.fingerprint, inspected:Math.floor(observed / 1000)};
}
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(await snapshot(process.argv[2],process.argv[3])));
}
