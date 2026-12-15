// Buyer-led ACP checkout. Only the existing UCP handoff can capture payment.
const acpVersion = "2026-04-17";
export async function serveAcp(request, env, url, handleCheckout) {
  const headers = { "API-Version": acpVersion, "Cache-Control": "no-store" };
  const reply = (data, status = 200) => Response.json(data, { status, headers });
  const fail = (message, status = 400) => reply({ type: "invalid_request", message }, status);
  const { pathname, origin } = url;
  if (pathname === "/.well-known/acp.json") {
    if (!["GET", "HEAD"].includes(request.method)) return fail("Use GET", 405);
    headers["Cache-Control"] = "public, max-age=600";
    headers["Access-Control-Allow-Origin"] = "*";
    return reply({
      protocol: { name: "acp", version: acpVersion, supported_versions: [acpVersion] },
      api_base_url: origin + "/acp/v1",
      transports: ["rest"],
      capabilities: { services: ["checkout"], supported_currencies: ["usd"] }
    });
  }
  const match = pathname.match(/^\/acp\/v1\/checkout_sessions(?:\/(cs_[A-Za-z0-9_-]{24})(?:\/(cancel|complete))?)?$/);
  if (!match) return fail("Unknown checkout resource", 404);
  const [, id, action] = match;
  const version = request.headers.get("API-Version");
  if (version && version !== acpVersion) return fail("Use API-Version " + acpVersion);
  const read = request.method === "GET";
  if (read ? !id || action : request.method !== "POST") return fail("Unsupported method", 405);
  const data = {};
  if (!read && !action) {
    const body = await request.json().catch(() => null);
    if (body?.currency?.toLowerCase?.() !== "usd" && (!id || body?.currency !== undefined)) return fail("Use usd");
    const item = body?.line_items?.[0];
    if (!Array.isArray(body?.line_items) || body.line_items.length !== 1 ||
        typeof item?.id !== "string" || !/^hallux-[a-z0-9-]+$/.test(item.id) ||
        (item.quantity ?? 1) !== 1) return fail("Choose one HALLUX credit pack from /.well-known/ucp");
    data.line_items = [{ item: { id: item.id }, quantity: 1 }];
  }
  // Never forward agent credentials, payment data, buyer details or client prices.
  const target = new URL("/ucp/v1/checkout-sessions" + (id ? "/" + id : "") + (action ? "/" + action : ""), origin);
  const method = read ? "GET" : id && !action ? "PUT" : "POST";
  const upstream = await handleCheckout(new Request(target, {
    method, headers: { "content-type": "application/json" },
    body: read ? undefined : JSON.stringify(data)
  }), env, target);
  const s = await upstream.json();
  if (!upstream.ok)
    return fail(s.messages?.[0]?.content || "Checkout unavailable", upstream.status);
  const line = s.line_items[0];
  const item = { id: line.item.id, name: line.item.title, unit_amount: line.item.price };
  return reply({
    id: s.id, status: s.status, currency: s.currency.toLowerCase(), expires_at: s.expires_at,
    line_items: [{ id: line.id, item, quantity: 1, totals: s.totals }],
    totals: s.totals, fulfillment_options: [], capabilities: {},
    links: s.links.map(link => link.type === "terms_of_service" ? { ...link, type: "terms_of_use" } : link),
    messages: s.continue_url ? [{ type: "info", content_type: "plain", content: "The buyer must pay with PayPal at continue_url." }] : [],
    continue_url: s.continue_url,
    order: s.order && { id: s.order.id, checkout_session_id: s.id, permalink_url: s.order.permalink_url }
  }, id ? 200 : 201);
}
