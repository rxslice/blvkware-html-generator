/*
 * Watchpin "check it yourself" tools for blvkware.dev.
 *
 * <div class="wp-check" data-mode="single"></div>   one endpoint or listing name
 * <div class="wp-check" data-mode="catalog"></div>  up to 50 endpoints or listing names
 *
 * Both call the free, public, CORS-open Watchpin endpoints directly from the
 * visitor's browser: /watchpin/v1/reputation?url= and /watchpin/v1/registry?name=.
 * Nothing is stored by this script, there is no account, and no key is needed.
 * Whatever the visitor types is sent to api.blvkware.dev, as stated in the tool.
 * All remote text is written with textContent, never innerHTML.
 */
(function () {
  'use strict';
  var API = 'https://api.blvkware.dev/watchpin/v1/';
  var MAX = 50;
  var PARALLEL = 4;
  var MAIL = 'russ@blvkware.dev';

  var CSS = [
    '.wp-check{background:var(--surface,#17140F);border:1px solid var(--line,rgba(245,240,230,.1));border-radius:14px;padding:1.4rem;margin:1.75rem 0}',
    '.wp-check h2,.wp-check h3{margin-top:0}',
    '.wp-check label{display:block;font-weight:700;color:var(--ink,#F5F0E6);margin-bottom:.4rem}',
    '.wp-check input[type=text],.wp-check textarea{width:100%;box-sizing:border-box;background:#060504;color:var(--ink,#F5F0E6);border:1px solid var(--line,rgba(245,240,230,.2));border-radius:10px;padding:.75rem .85rem;font:.85rem/1.5 var(--mono,ui-monospace,monospace)}',
    '.wp-check textarea{min-height:8.5rem;resize:vertical}',
    '.wp-check input:focus-visible,.wp-check textarea:focus-visible,.wp-check button:focus-visible{outline:2px solid var(--accent,#D4F24A);outline-offset:2px}',
    '.wp-row{display:flex;gap:.6rem;flex-wrap:wrap}.wp-row input{flex:1 1 16rem;width:auto!important}',
    '.wp-check button,.wp-check .wp-btn{cursor:pointer;display:inline-block;background:var(--accent,#D4F24A);color:#14170A;font:700 1rem var(--font,system-ui,sans-serif);padding:.75rem 1.3rem;border:0;border-radius:10px;text-decoration:none}',
    '.wp-check button[disabled]{opacity:.55;cursor:progress}',
    '.wp-check .wp-2{background:transparent;color:var(--ink-2,#A89D8B);border:1px solid var(--line,rgba(245,240,230,.2));font-weight:600}',
    '.wp-hint{font-size:.82rem;color:var(--ink-2,#A89D8B);margin:.5rem 0 0}',
    '.wp-out{margin-top:1.1rem}.wp-out:empty{display:none}',
    '.wp-chip{display:inline-block;border-radius:999px;padding:.1rem .7rem;font:700 .8rem var(--mono,ui-monospace,monospace);border:1px solid var(--line,rgba(245,240,230,.2));color:var(--ink,#F5F0E6)}',
    '.wp-ALLOW{color:var(--accent,#D4F24A);border-color:var(--accent,#D4F24A)}.wp-REVIEW{color:var(--brass,#D9B65C);border-color:var(--brass,#D9B65C)}.wp-BLOCK{color:var(--warm,#E8734A);border-color:var(--warm,#E8734A)}',
    '.wp-card{border:1px solid var(--line,rgba(245,240,230,.1));border-radius:10px;padding:1rem;margin:0 0 .8rem}',
    '.wp-card p{margin:.4rem 0 0}',
    '.wp-sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.7rem;margin:0 0 1rem}',
    '.wp-sum div{border:1px solid var(--line,rgba(245,240,230,.1));border-radius:10px;padding:.7rem}',
    '.wp-sum b{display:block;font-size:1.35rem;color:var(--ink,#F5F0E6);font-variant-numeric:tabular-nums}.wp-sum span{font-size:.8rem;color:var(--ink-2,#A89D8B)}',
    '.wp-check table{width:100%;min-width:32rem;border-collapse:collapse;font-size:.85rem}',
    '.wp-check td,.wp-check th{padding:.5rem .5rem;border-bottom:1px solid var(--line,rgba(245,240,230,.1));text-align:left;vertical-align:top}',
    '.wp-check td.wp-ep{font-family:var(--mono,ui-monospace,monospace);overflow-wrap:anywhere;max-width:22rem}',
    '.wp-actions{display:flex;gap:.6rem;flex-wrap:wrap;margin-top:.9rem}',
    '.wp-err{color:var(--warm,#E8734A)}'
  ].join('\n');

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }

  // Host names ignore case. Paths, trailing slashes and registry IDs may be distinct.
  function keyOf(value) {
    if (/^https:\/\//i.test(value)) {
      try { return new URL(value).href; } catch (_) {}
    }
    return value;
  }

  function classify(token) {
    if (/^https:\/\//i.test(token)) {
      try {
        var parsed = new URL(token);
        if (parsed.username || parsed.password || /[?#]/.test(token))
          return { kind: 'bad', value: '[withheld]', why: 'Remove credentials, query strings and fragments before checking.' };
      } catch (_) { return { kind: 'bad', value: '[invalid URL]', why: 'Invalid public URL.' }; }
    }
    if (/^https:\/\//i.test(token)) return { kind: 'url', value: token };
    if (/^http:\/\//i.test(token)) return { kind: 'bad', value: token, why: 'Only https endpoints can be looked up.' };
    if (/^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._\/-]*$/i.test(token)) return { kind: 'name', value: token };
    return { kind: 'bad', value: token, why: 'Not an https endpoint or a registry name such as io.github.owner/server.' };
  }

  function parse(text) {
    var seen = Object.create(null), out = [];
    String(text || '').split(/[\s,;]+/).forEach(function (t) {
      t = t.replace(/^["'<(]+|["'>),.]+$/g, '');
      if (!t || seen[keyOf(t)]) return;
      seen[keyOf(t)] = 1;
      out.push(classify(t));
    });
    return out;
  }

  function getJson(path) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : null;
    return fetch(API + path, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (b) { return { status: r.status, body: b || {} }; });
    }).then(function (x) { if (timer) clearTimeout(timer); return x; }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }

  // One input becomes one or more rows.
  function lookup(item) {
    if (item.kind === 'bad') return Promise.resolve([{ input: item.value, endpoint: item.value, state: 'invalid', note: item.why }]);
    if (item.kind === 'url') {
      return getJson('reputation?url=' + encodeURIComponent(item.value)).then(function (r) {
        var b = r.body;
        if (r.status === 400) return [{ input: item.value, endpoint: item.value, state: 'invalid', note: b.message || 'Not a valid endpoint.' }];
        if (r.status !== 200) return [{ input: item.value, endpoint: item.value, state: 'error', note: 'Lookup failed (' + r.status + ').' }];
        if (!b.known) return [{ input: item.value, endpoint: b.endpoint || item.value, state: 'unknown', note: 'Not in Watchpin\u2019s observations yet.' }];
        return [{ input: item.value, endpoint: b.endpoint, state: 'seen', verdict: b.verdict, tools: b.tools, versions: b.distinctVersions, firstSeen: b.firstSeen, last: b.lastInspected }];
      }, function () { return [{ input: item.value, endpoint: item.value, state: 'error', note: 'Network error.' }]; });
    }
    return getJson('registry?name=' + encodeURIComponent(item.value)).then(function (r) {
      var b = r.body;
      if (r.status === 404) return [{ input: item.value, endpoint: item.value, state: 'unknown', note: 'No remote endpoint with this name in the registry crawl.' }];
      if (r.status !== 200 || !Array.isArray(b.endpoints)) return [{ input: item.value, endpoint: item.value, state: 'error', note: 'Lookup failed (' + r.status + ').' }];
      return b.endpoints.map(function (e) {
        if (e.crawlStatus === 'inspected') return { input: item.value, endpoint: e.endpoint, state: 'seen', verdict: e.verdict, tools: e.tools, last: e.lastInspected, via: 'registry' };
        return { input: item.value, endpoint: e.endpoint, state: 'unreadable', note: (e.note || e.crawlStatus || 'Not inspected') + '' };
      });
    }, function () { return [{ input: item.value, endpoint: item.value, state: 'error', note: 'Network error.' }]; });
  }

  function runAll(items, onRow) {
    var results = [], i = 0, active = 0, done = 0;
    function flat() {
      var seen = Object.create(null), out = [];
      results.forEach(function (rs) {
        (rs || []).forEach(function (r) {
          var k = keyOf(r.endpoint), j = seen[k];
          if (j == null) { seen[k] = out.length; out.push(r); }
          else if (r.state === 'seen' && (out[j].state !== 'seen' || (out[j].versions == null && r.versions != null))) out[j] = r;
        });
      });
      return out;
    }
    return new Promise(function (resolve) {
      function next() {
        while (active < PARALLEL && i < items.length) {
          (function (it, idx) {
            active++;
            lookup(it).then(function (r) { results[idx] = r; done++; onRow(done); active--; next(); });
          })(items[i], i);
          i++;
        }
        if (active === 0 && i >= items.length) resolve(flat());
      }
      next();
    });
  }

  function ago(iso) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return 'unknown';
    var h = (Date.now() - t) / 36e5;
    if (h < 1) return 'under an hour ago';
    if (h < 48) return Math.round(h) + ' h ago';
    return Math.round(h / 24) + ' days ago';
  }

  function chip(v) { return el('span', { 'class': 'wp-chip wp-' + (v || 'x') }, v || 'no verdict'); }

  var VERDICT_NOTE = {
    ALLOW: 'No rule matched the tool text on the last inspection.',
    REVIEW: 'Something is worth a look: often a changed tool, sometimes a heuristic that is wrong. Read the tool text before you decide.',
    BLOCK: 'A critical rule matched the tool text. Most registry BLOCKs we hand-read were ordinary wording, so read the matched text before concluding anything.'
  };

  /* ---------- single endpoint ---------- */
  function mountSingle(root) {
    root.appendChild(el('h2', null, 'Check a server you use'));
    root.appendChild(el('p', null, 'Paste an MCP endpoint or a registry name. You get what Watchpin last observed: verdict, tool count, how many versions it has seen, and when it last looked. Free, no sign-up, nothing is called on the server.'));
    var form = el('form', { novalidate: '' });
    var label = el('label', { 'for': 'wp-single-in' }, 'MCP endpoint (https) or registry name');
    var row = el('div', { 'class': 'wp-row' });
    var input = el('input', { type: 'text', id: 'wp-single-in', placeholder: 'https://mcp.example.com/mcp  or  io.github.owner/server', autocomplete: 'off', spellcheck: 'false', inputmode: 'url' });
    var go = el('button', { type: 'submit' }, 'Check');
    row.appendChild(input); row.appendChild(go);
    form.appendChild(label); form.appendChild(row);
    form.appendChild(el('p', { 'class': 'wp-hint' }, 'The text you enter is sent to api.blvkware.dev. Use public endpoints only, without credentials or private paths.'));
    var out = el('div', { 'class': 'wp-out', 'aria-live': 'polite' });
    root.appendChild(form); root.appendChild(out);

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var items = parse(input.value).slice(0, 1);
      out.textContent = '';
      if (!items.length) { out.appendChild(el('p', { 'class': 'wp-err' }, 'Enter an endpoint or a registry name.')); return; }
      go.disabled = true; go.textContent = 'Checking\u2026';
      lookup(items[0]).then(function (rows) {
        go.disabled = false; go.textContent = 'Check';
        rows.slice(0, 5).forEach(function (r) { out.appendChild(card(r)); });
        out.appendChild(nextSteps());
      });
    });

    function card(r) {
      var c = el('div', { 'class': 'wp-card' });
      c.appendChild(el('code', null, r.endpoint));
      if (r.state === 'seen') {
        var p = el('p'); p.appendChild(chip(r.verdict)); p.appendChild(document.createTextNode('  ' + (r.tools != null ? r.tools + ' tools' : '') + (r.versions != null ? ' \u00b7 ' + r.versions + (r.versions === 1 ? ' version' : ' versions') + ' seen since ' + String(r.firstSeen).slice(0, 10) : '') + ' \u00b7 last inspected ' + ago(r.last)));
        c.appendChild(p);
        if (VERDICT_NOTE[r.verdict]) c.appendChild(el('p', null, VERDICT_NOTE[r.verdict]));
        if (r.versions > 1) c.appendChild(el('p', null, 'Its tool definitions have changed since Watchpin first saw it. A drift monitor tells you when that happens again.'));
      } else if (r.state === 'unknown') {
        c.appendChild(el('p', null, r.note + ' Watchpin only knows endpoints from the official MCP Registry crawl and anything someone has inspected. A fresh inspection costs $0.008 and fetches the tool list now: POST /watchpin/v1/inspect.'));
      } else if (r.state === 'unreadable') {
        c.appendChild(el('p', null, 'Listed, but not readable by a stranger: ' + r.note));
      } else {
        c.appendChild(el('p', { 'class': 'wp-err' }, r.note || 'Lookup failed.'));
      }
      return c;
    }

    function nextSteps() {
      var d = el('div', { 'class': 'wp-actions' });
      d.appendChild(link('Get alerted when its tools change ($1 per 30 days)', '/audit/#monitor', true));
      d.appendChild(link('Run a fresh inspection', 'https://api.blvkware.dev/watchpin', false));
      d.appendChild(link('I run a registry or gateway', '/watchpin-feed/#evaluate', false));
      return d;
    }
  }

  function link(text, href, primary) {
    var a = el('a', { 'class': 'wp-btn' + (primary ? '' : ' wp-2'), href: href }, text);
    return a;
  }

  /* ---------- catalog ---------- */
  var snapshot = '/assets/watchpin-catalog-2026-12-28.json';
  function evidence(row, data) {
    if (!data || !data.index || data.asOf !== '2026-12-28') return Promise.resolve();
    row.catalog = 'No exact match';
    if (!/^https:\/\//i.test(row.endpoint) || row.state === 'invalid') {
      row.catalog = 'No endpoint to match';
      return Promise.resolve();
    }
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(keyOf(row.endpoint))).then(function (buf) {
      var id = Array.from(new Uint8Array(buf, 0, 16), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      var rec = data.index[id];
      if (!rec) return;
      var names = ['Claude', 'GitHub', 'Docker', 'ToolHive'].filter(function (k) {
        return Object.prototype.hasOwnProperty.call(rec, k);
      });
      if (!names.length) return;
      row.catalog = names.map(function (k) {
        return k + (Number.isInteger(rec[k]) ? ' (' + rec[k] + ' declared)' : '');
      }).join(', ');
      if (Number.isInteger(rec.common)) {
        row.catalog += rec.common === rec.Docker && rec.common === rec.ToolHive ?
          ' · same tool names' : ' · review differences (' + rec.common + ' names in common)';
      }
    });
  }

  function enrich(rows) {
    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 4000);
    return fetch(snapshot, { signal: controller.signal }).then(function (r) {
      if (!r.ok) throw new Error('Snapshot unavailable');
      return r.json();
    }).then(function (data) {
      return Promise.all(rows.map(function (row) { return evidence(row, data); }));
    }).catch(function () { /* Keep API results available during snapshot outages. */ })
      .then(function () { clearTimeout(timeout); return rows; });
  }

  function mountCatalog(root) {
    root.appendChild(el('h3', null, 'Check your catalog now'));
    root.appendChild(el('p', null, 'Paste up to ' + MAX + ' remote MCP endpoints or registry names, one per line. The results come from the free Watchpin endpoints, straight from your browser, with no sign-up. You see how many of your servers Watchpin has actually observed, how fresh those observations are, and how many have changed.'));
    var form = el('form', { novalidate: '' });
    form.appendChild(el('label', { 'for': 'wp-cat-in' }, 'Endpoints or registry names'));
    var ta = el('textarea', { id: 'wp-cat-in', placeholder: 'https://mcp.example.com/mcp\nio.github.owner/server', spellcheck: 'false', autocomplete: 'off' });
    form.appendChild(ta);
    form.appendChild(el('p', { 'class': 'wp-hint' }, 'What you paste is sent to api.blvkware.dev, one lookup per line. Use public endpoints only, without credentials, customer identifiers or private paths.'));
    var go = el('button', { type: 'submit' }, 'Check my catalog');
    form.appendChild(el('p')); form.lastChild.appendChild(go);
    var out = el('div', { 'class': 'wp-out', 'aria-live': 'polite' });
    root.appendChild(form); root.appendChild(out);

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var all = parse(ta.value);
      out.textContent = '';
      if (!all.length) { out.appendChild(el('p', { 'class': 'wp-err' }, 'Paste at least one endpoint or registry name.')); return; }
      var items = all.slice(0, MAX);
      go.disabled = true;
      var progress = el('p', { 'class': 'wp-hint' }, '');
      out.appendChild(progress);
      runAll(items, function (n) { progress.textContent = 'Checked ' + n + ' of ' + items.length + '\u2026'; }).then(enrich).then(function (rows) {
        go.disabled = false;
        out.textContent = '';
        if (all.length > MAX) out.appendChild(el('p', { 'class': 'wp-hint' }, 'Only the first ' + MAX + ' were checked. A Feed key reads a whole catalog in bulk.'));
        render(out, rows);
      });
    });
  }

  function median(a) { if (!a.length) return null; a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }

  function summarize(rows) {
    var seen = rows.filter(function (r) { return r.state === 'seen'; });
    var ages = seen.map(function (r) { return (Date.now() - Date.parse(r.last)) / 864e5; }).filter(isFinite);
    var counts = { ALLOW: 0, REVIEW: 0, BLOCK: 0 };
    seen.forEach(function (r) { if (counts[r.verdict] != null) counts[r.verdict]++; });
    var bad = rows.filter(function (r) { return r.state === 'invalid' || r.state === 'error'; }).length;
    var changedKnown = seen.filter(function (r) { return r.versions != null; });
    return {
      total: rows.length - bad, seen: seen.length,
      matchPct: rows.length - bad ? Math.round(100 * seen.length / (rows.length - bad)) : 0,
      medianAge: median(ages), counts: counts,
      changed: changedKnown.filter(function (r) { return r.versions > 1; }).length, changedOf: changedKnown.length,
      unknown: rows.filter(function (r) { return r.state === 'unknown'; }).length,
      unreadable: rows.filter(function (r) { return r.state === 'unreadable'; }).length,
      invalid: rows.filter(function (r) { return r.state === 'invalid' || r.state === 'error'; }).length
    };
  }

  function render(out, rows) {
    var s = summarize(rows);
    var g = el('div', { 'class': 'wp-sum' });
    function tile(big, small) { var d = el('div'); d.appendChild(el('b', null, big)); d.appendChild(el('span', null, small)); g.appendChild(d); }
    tile(s.seen + ' of ' + s.total, 'endpoints Watchpin has observed (' + s.matchPct + '%)');
    tile(s.medianAge == null ? '\u2013' : (s.medianAge < 2 ? Math.round(s.medianAge * 24) + ' h' : Math.round(s.medianAge) + ' days'), 'median age of the last inspection');
    tile(s.changedOf ? s.changed + ' of ' + s.changedOf : 'Unavailable', 'with changed tool definitions since first seen (endpoint inputs only)');
    tile(s.counts.ALLOW + ' / ' + s.counts.REVIEW + ' / ' + s.counts.BLOCK, 'ALLOW / REVIEW / BLOCK');
    out.appendChild(g);
    if (s.unknown || s.unreadable || s.invalid) {
      out.appendChild(el('p', { 'class': 'wp-hint' }, 'Coverage details: ' + s.unknown + ' not observed, ' + s.unreadable + ' listed but unreadable (auth, opt-out or failed), ' + s.invalid + ' not looked up. Treat those as unknown, not as safe.'));
    }
    var wrap = el('div', { style: 'overflow-x:auto' });
    var t = el('table');
    var head = el('tr');
    ['Endpoint', 'Verdict', 'Observed tools', 'Versions', 'Last inspected', 'Catalog evidence · 28 Dec 2026'].forEach(function (h) { head.appendChild(el('th', null, h)); });
    t.appendChild(head);
    rows.forEach(function (r) {
      var tr = el('tr');
      tr.appendChild(el('td', { 'class': 'wp-ep' }, r.endpoint));
      var v = el('td');
      if (r.state === 'seen') v.appendChild(chip(r.verdict)); else v.textContent = r.state === 'unknown' ? 'not observed' : r.state === 'unreadable' ? 'unreadable' : r.state;
      tr.appendChild(v);
      tr.appendChild(el('td', null, r.state === 'seen' && r.tools != null ? String(r.tools) : '\u2013'));
      tr.appendChild(el('td', null, r.state === 'seen' && r.versions != null ? String(r.versions) : '\u2013'));
      tr.appendChild(el('td', null, r.state === 'seen' ? ago(r.last) : (r.note || '')));
      tr.appendChild(el('td', null, r.catalog || 'Snapshot unavailable'));
      t.appendChild(tr);
    });
    wrap.appendChild(t); out.appendChild(wrap);

    var acts = el('div', { 'class': 'wp-actions' });
    var csv = el('button', { type: 'button', 'class': 'wp-2' }, 'Download CSV');
    csv.addEventListener('click', function () { download(rows); });
    var mailBody = [
      'Hi,', '',
      'I ran my catalog through the Watchpin checker on blvkware.dev and would like a free 30-day Feed key to evaluate it properly.', '',
      'Result: ' + s.seen + ' of ' + s.total + ' endpoints observed (' + s.matchPct + '%); ALLOW/REVIEW/BLOCK = ' + s.counts.ALLOW + '/' + s.counts.REVIEW + '/' + s.counts.BLOCK + '; ' + (s.changedOf ? s.changed + ' of ' + s.changedOf + ' with changed tool definitions.' : 'version counts unavailable.'), '',
      'Company / product:', 'Registry, directory or gateway:', 'How you would use it (display to users, block/warn, internal review):', 'Catalog size:'
    ].join('\n');
    var ask = el('a', { 'class': 'wp-btn', href: 'mailto:' + MAIL + '?subject=' + encodeURIComponent('Watchpin Feed 30-day key: ' + s.seen + ' of ' + s.total + ' observed') + '&body=' + encodeURIComponent(mailBody) }, 'Email me a free 30-day Feed key');
    acts.appendChild(ask); acts.appendChild(csv);
    if (s.seen > 0) {
      acts.appendChild(link('See the $495 analyst review', '/watchpin-feed/#pilot', false));
      acts.appendChild(link('Subscribe monthly ($1,500)', '/hallux/checkout/?plan=feed-monthly', false));
    } else {
      out.appendChild(el('p', { 'class': 'wp-hint' }, 'No observed matches in this result. Check unavailable entries and ask us to confirm coverage before paying.'));
    }
    out.appendChild(acts);
    out.appendChild(el('p', { 'class': 'wp-hint' }, 'The email draft carries only the counts above, not your list. Verdicts are static readings of tool text, not certifications. A Feed key adds the live change stream, full tool definitions and display rights.'));
  }

  function download(rows) {
    function q(v) { v = v == null ? '' : String(v); if (/^\s*[=+@-]/.test(v)) v = "'" + v; return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    var lines = [['endpoint', 'state', 'verdict', 'tools', 'versions_seen', 'first_seen', 'last_inspected', 'note', 'catalog_evidence_2026_12_28'].join(',')];
    rows.forEach(function (r) { lines.push([r.endpoint, r.state, r.verdict, r.tools, r.versions, r.firstSeen, r.last, r.note, r.catalog || 'Snapshot unavailable'].map(q).join(',')); });
    var blob = new Blob([lines.join('\n') + '\n'], { type: 'text/csv' });
    var a = el('a', { href: URL.createObjectURL(blob), download: 'watchpin-catalog-check.csv' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function init() {
    var nodes = document.querySelectorAll('.wp-check');
    if (!nodes.length) return;
    var style = el('style'); style.textContent = CSS; document.head.appendChild(style);
    Array.prototype.forEach.call(nodes, function (n) {
      n.textContent = '';
      if (n.getAttribute('data-mode') === 'catalog') mountCatalog(n); else mountSingle(n);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
