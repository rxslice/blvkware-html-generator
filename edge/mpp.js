import { keccak_256 } from "./keccak.js";

const utf8 = new TextEncoder();
const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const pack = value => encode(utf8.encode(JSON.stringify(value)));
const unpack = value => JSON.parse(new TextDecoder().decode(Uint8Array.from(
  atob(value.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0)
)));

async function challengeId(secret, url, request, expires, salt) {
  const key = await crypto.subtle.importKey("raw", utf8.encode("blvkware-mpp-v1:" + secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const input = utf8.encode(JSON.stringify([url, request, expires, salt]));
  return salt + "." + encode(new Uint8Array(await crypto.subtle.sign("HMAC", key, input)));
}

// Both protocols use USDC transferWithAuthorization. CORDON remains responsible
// for signature verification, replay prevention, settlement and fulfillment.
export async function paidRead(request, url, env, gateway) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Payment-Signature, Content-Type, Accept-Payment"
  } });
  const auth = request.headers.get("Authorization") || "";
  const headers = new Headers(request.headers);
  if (headers.has("payment-signature") || headers.has("x-payment") || !env.OAUTH_SECRET)
    return gateway(request, url);
  const quote = await gateway(request, url);
  if (quote.status !== 402 || !quote.headers.has("payment-required")) return quote;
  const { accepts, resource } = unpack(quote.headers.get("payment-required"));
  const terms = accepts[0];
  if (terms.network !== "eip155:8453" || terms.scheme !== "exact") return quote;
  const realm = url.host;
  const offer = pack({
    amount: terms.amount, currency: terms.asset,
    methodDetails: { chainId: 8453, credentialTypes: ["authorization"], decimals: 6 },
    recipient: terms.payTo
  });
  const sign = (expires, salt) => challengeId(env.OAUTH_SECRET, url.href, offer, expires, salt);
  async function challenge(response) {
    const expires = new Date(Date.now() + 90000).toISOString();
    const id = await sign(expires, crypto.randomUUID());
    const result = new Response(response.body, response);
    result.headers.set("WWW-Authenticate", 'Payment id="' + id + '", realm="' + realm +
      '", method="evm", intent="charge", request="' + offer + '", expires="' + expires + '"');
    result.headers.set("Access-Control-Expose-Headers", "WWW-Authenticate, Payment-Required, Payment-Response, Payment-Receipt");
    return result;
  }
  if (!/^Payment /i.test(auth) || auth.length > 8192) return challenge(quote);
  let proof;
  try {
    const { challenge: c, payload: p } = unpack(auth.slice(8));
    const until = Date.parse(c.expires);
    if (c.realm !== realm || c.intent !== "charge" || c.method !== "evm" || c.request !== offer ||
        !(until > Date.now()) || c.id !== await sign(c.expires, c.id.split(".")[0])) return challenge(quote);
    const nonce = "0x" + Array.from(keccak_256(utf8.encode(JSON.stringify([c.id, realm]))),
      byte => byte.toString(16).padStart(2, "0")).join("");
    if (p.type !== "authorization" || p.nonce !== nonce || p.value !== terms.amount ||
        p.to.toLowerCase() !== terms.payTo.toLowerCase() || p.validBefore !== String(Math.floor(until / 1000)) ||
        !/^0x[0-9a-f]{40}$/i.test(p.from) || !/^0x[0-9a-f]{130}$/i.test(p.signature) ||
        !/^[0-9]{1,12}$/.test(p.validAfter)) return challenge(quote);
    const { from, to, value, validAfter, validBefore, signature } = p;
    proof = { x402Version: 2, resource, accepted: terms,
      payload: { signature, authorization: { from, to, value, validAfter, validBefore, nonce } } };
  } catch {
    return challenge(quote);
  }
  headers.delete("Authorization");
  headers.set("Payment-Signature", btoa(String.fromCharCode(...utf8.encode(JSON.stringify(proof)))));
  const paid = await gateway(new Request(request, { headers }), url);
  if (paid.status === 402) return challenge(paid);
  if (!paid.ok || !paid.headers.has("payment-response")) return paid;
  const settlement = unpack(paid.headers.get("payment-response"));
  if (settlement.success && settlement.transaction) {
    paid.headers.set("Payment-Receipt", pack({ method: "evm", status: "success",
      timestamp: new Date().toISOString(), reference: settlement.transaction }));
    paid.headers.set("Access-Control-Expose-Headers", "Payment-Receipt, Payment-Response");
  }
  return paid;
}
