import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

test("ACP advertises only buyer-handoff checkout, with server pricing", async () => {
  const store = new Map();
  const env = {
    COMMERCE: { get: key => JSON.parse(store.get(key) || "null"), put: (key, value) => store.set(key, value) },
    HALLUX: { fetch: url => {
      assert.ok(url.endsWith("/billing/config"));
      return Response.json({ currency: "USD", packs: [{ id: "starter", name: "Starter", amount: "5.00" }] });
    } }
  };
  const call = async (path, body, status = 200) => {
    const r = await worker.fetch(new Request(path, body ? { method: "POST", body: JSON.stringify(body) } : {}), env);
    assert.equal(r.status, status);
    return r.json();
  };
  const doc = await call("https://blvkware.dev/.well-known/acp.json");
  assert.equal(doc.protocol.name, "acp");
  assert.deepEqual(doc.transports, ["rest"]);
  assert.deepEqual(doc.capabilities.services, ["checkout"]);
  const base = doc.api_base_url + "/checkout_sessions";
  await call(base, { currency: "usd", line_items: [{ id: "constructor" }] }, 400);
  const req = { currency: "usd", line_items: [{ id: "hallux-starter", unit_amount: 1 }], capabilities: {} };
  const session = await call(base, req, 201);
  const path = base + "/" + session.id;
  assert.equal(session.line_items[0].item.unit_amount, 500);
  assert.equal(session.continue_url, "https://blvkware.dev/checkout/ucp/" + session.id);
  assert.deepEqual(await call(path), session);
  assert.equal((await call(path, req)).status, "requires_escalation");
  assert.equal((await call(path + "/complete", {})).status, "requires_escalation");
  assert.equal((await call(path + "/cancel", {})).status, "canceled");
  await call(path + "/complete", {}, 409);
});
