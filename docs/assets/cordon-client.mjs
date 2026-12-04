// Copyright 2026 BlvkWare. Business Source License 1.1, including Additional Use Grant.
// License: https://blvkware.dev/legal/bsl-1.1/
// Dependency-free Node 22+/Workers client. No automatic paid retries.
const encoder = new TextEncoder();
const canonical = v => v === null || typeof v !== 'object' ? JSON.stringify(v)
  : Array.isArray(v) ? '[' + v.map(canonical).join(',') + ']'
  : '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
const hash = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');

// Inspect decoded strings, including keys: JSON.stringify alone can conceal words
// behind JSON escapes. Never silently omit oversized or unsupported branches.
export function toolResultText(value) {
  let count = 0, size = 0;
  const lines = [], seen = new Set();
  function add(s) {
    size += s.length + 1;
    if (size > 400000) throw new RangeError('Tool result exceeds 400000 characters');
    lines.push(s);
  }
  function visit(v, depth) {
    if (++count > 10000 || depth > 32) throw new RangeError('Tool result exceeds structural limits');
    if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) {
      if (typeof v === 'number' && !Number.isFinite(v)) throw new TypeError('Non-finite number');
      add(String(v)); return;
    }
    if (typeof v !== 'object' || (!Array.isArray(v) && ![Object.prototype, null].includes(Object.getPrototypeOf(v)))) throw new TypeError('Expected JSON data');
    if (seen.has(v)) throw new TypeError('Cyclic tool result');
    seen.add(v);
    for (const k of Object.keys(v)) {
      const d = Object.getOwnPropertyDescriptor(v, k);
      if (!d || !('value' in d)) throw new TypeError('Accessors are not JSON data');
      add(k); visit(d.value, depth + 1);
    }
    seen.delete(v);
  }
  visit(value, 0);
  return lines.join('\n') || '{}';
}

export async function verifyReceipt(result, trustedJwks, { content, requireSanitized = true } = {}) {
  try {
    const r = result.receipt;
    if (!r || r.alg !== 'Ed25519' || r.canonicalization !== 'RFC8785' || !Array.isArray(r.covers)) return false;
    const required = ['checkedAt', 'contentSha256', 'verdict', 'risk', 'rulesVersion'];
    if (requireSanitized) required.push('sanitizedSha256');
    const allowed = new Set([...required, 'sanitizedSha256', 'url']);
    if (new Set(r.covers).size !== r.covers.length || required.some(k => !r.covers.includes(k)) || r.covers.some(k => !allowed.has(k))) return false;
    if (!['clean', 'suspicious', 'hostile'].includes(result.verdict) || !Number.isInteger(result.risk) || result.risk < 0 || result.risk > 100) return false;
    if (!Number.isFinite(Date.parse(result.checkedAt)) || typeof result.rulesVersion !== 'string' || !/^[a-f0-9]{64}$/.test(result.contentSha256)) return false;
    if (content !== undefined && await hash(content) !== result.contentSha256) return false;
    if (r.covers.includes('sanitizedSha256')) {
      const sanitized = result.sanitized ?? result.markdown;
      if (typeof sanitized !== 'string' || await hash(sanitized) !== result.sanitizedSha256) return false;
    }
    const matches = trustedJwks.keys.filter(k => k.kid === r.keyId && k.kty === 'OKP' && k.crv === 'Ed25519' && !k.d);
    if (matches.length !== 1 || typeof r.signature !== 'string' || !/^[A-Za-z0-9_-]{86}$/.test(r.signature)) return false;
    const payload = {};
    for (const k of r.covers) {
      payload[k] = k === 'url' ? result.finalUrl ?? result.url : result[k];
      if (payload[k] === undefined) return false;
    }
    const key = await crypto.subtle.importKey('jwk', matches[0], { name: 'Ed25519' }, false, ['verify']);
    const bytes = Uint8Array.from(atob(r.signature.replace(/-/g, '+').replace(/_/g, '/') + '=='), c => c.charCodeAt(0));
    return await crypto.subtle.verify('Ed25519', key, bytes, encoder.encode(canonical(payload)));
  } catch { return false; }
}

export function createCordonClient({ baseUrl = 'https://cordon.blvkware.dev', apiKey, fetch: request = globalThis.fetch } = {}) {
  const base = new URL(baseUrl);
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || base.pathname !== '/') throw new TypeError('Use a trusted HTTPS service origin');
  async function scan(content, { format = 'text', mode = 'flag', signal } = {}) {
    if (typeof content !== 'string' || !content.length) throw new TypeError('content is required');
    const response = await request(new URL('/v1/scan', base), {
      method: 'POST', redirect: 'error', signal: signal ?? AbortSignal.timeout(30000),
      headers: { 'content-type': 'application/json', ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}) },
      body: JSON.stringify({ content, format, mode })
    });
    const result = await response.json();
    if (!response.ok) { const e = new Error(`CORDON ${response.status}: ${result.error || 'request failed'}`); e.status = response.status; e.result = result; throw e; }
    return result;
  }
  return {
    scan,
    async scanToolResult(value, options = {}) {
      const text = toolResultText(value);
      // A text inspection, not a sanitized replacement of the original object.
      return { inspection: await scan(text, { ...options, format: 'text' }), inspectedText: text };
    },
    async jwks() {
      const response = await request(new URL('/.well-known/jwks.json', base), { redirect: 'error', signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`CORDON keys: ${response.status}`);
      return response.json();
    }
  };
}

// Host-configured policy boundary. Never return unverified content on failure.
export function createToolResultGuard({ client = createCordonClient(), maxAgeMs = 300000,
  futureSkewMs = 30000, now = Date.now } = {}) {
  if (!Number.isFinite(maxAgeMs) || maxAgeMs <= 0 || !Number.isFinite(futureSkewMs) || futureSkewMs < 0) throw new TypeError('Invalid receipt time policy');
  return async function inspect(value, { signal } = {}) {
    let content;
    try { content = toolResultText(value); }
    catch { return { decision: 'block', reason: 'unsupported_input' }; }
    try {
      // One scan only: an uncertain paid result must not be automatically retried.
      const result = await client.scan(content, { format: 'text', mode: 'flag', signal });
      if (!await verifyReceipt(result, await client.jwks(), { content })) return { decision: 'block', reason: 'invalid_receipt' };
      const age = now() - Date.parse(result.checkedAt);
      if (!Number.isFinite(age) || age > maxAgeMs || age < -futureSkewMs) return { decision: 'block', reason: 'receipt_time' };
      const evidence = { checkedAt: result.checkedAt, rulesVersion: result.rulesVersion,
        contentSha256: result.contentSha256, sanitizedSha256: result.sanitizedSha256,
        verdict: result.verdict, risk: result.risk, receipt: result.receipt };
      if (result.verdict === 'hostile') return { decision: 'block', reason: 'hostile', evidence };
      if (result.verdict !== 'clean' || result.risk !== 0) return { decision: 'review', reason: 'instruction_signals', evidence };
      return { decision: 'allow', reason: 'verified_clean_inspection', text: result.sanitized, evidence };
    } catch (error) {
      return { decision: 'block', reason: error?.status === 402 ? 'payment_required' : 'inspection_unavailable' };
    }
  };
}
