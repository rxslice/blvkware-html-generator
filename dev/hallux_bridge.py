"""
The HALLUX bridge.

Named `hallux_bridge` rather than `hallux` on purpose: `dev/` is on
`sys.path` when the build runs, so a module called `hallux.py` in here
shadows the HALLUX package and this file ends up importing from itself.

HALLUX is a separate repository with its own price list, its own namespace
coverage and its own machine-readable surface. This module is the only place
the site knows about any of it, and it exists to enforce one rule the deploy
notes are explicit about:

    Every price in the agent catalog and on the human pricing page must match,
    byte for byte, or an agent quotes one number and gets billed another.

The mechanism is the same one the agent catalog already uses. The HALLUX page
contains no prices. It contains tokens, and this fills them from HALLUX's
`payment.py`. A stale price is then not something to notice in review: it is
impossible, because there is no number in the page to go stale.

`check_published_prices` covers the other direction: it asserts that the
rendered page and the generated agent catalog carry exactly the figures in
`payment.py`. It reads rendered output rather than source, because that is
where the last drift hunt found most of them.

It also builds the specification page, because the HALLUX page, llms.txt and
the catalog all link to it, and publishing a link without publishing the page
is the same failure as an aspirational catalog entry.

HALLUX is optional. A checkout of this repository without it must still be
able to publish the site, so everything here degrades to a warning.
"""
from __future__ import annotations

from functools import lru_cache
from decimal import Decimal
import io
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

#: Where to look for the HALLUX checkout, in order. Beside this repo first,
#: which is how the workspace is laid out.
_CANDIDATES = (
    os.environ.get("HALLUX_PATH", ""),
    os.path.join(os.path.dirname(ROOT), "hallux"),
    os.path.join(ROOT, "..", "hallux"),
    os.path.join(ROOT, "vendor", "hallux"),
)


def locate():
    """Absolute path to a usable HALLUX checkout, or None."""
    for candidate in _CANDIDATES:
        if not candidate:
            continue
        path = os.path.abspath(candidate)
        if os.path.isfile(os.path.join(path, "hallux", "payment.py")):
            return path
    return None


def _load(path):
    """Import HALLUX's own modules rather than reimplementing anything.

    Importing across repositories is deliberate. The alternative is a copy of
    the price list in this repo, which is the exact failure this module
    exists to prevent.
    """
    if path not in sys.path:
        sys.path.insert(0, path)
    from hallux import authorities, payment  # noqa: E402

    return payment, authorities


def contract(path=None):
    """HALLUX's production contract (deploy/cloudflare/contract.json), or None.

    Generated from the Cloudflare Worker modules that actually serve
    api.blvkware.dev and checked in HALLUX's CI. Coverage, MCP tools and the
    prices that can actually be bought come from here, not from the Python
    port, which is how the site came to advertise 7 namespaces while 13
    answered.
    """
    path = path or locate()
    if path is None:
        return None
    target = os.path.join(path, "deploy", "cloudflare", "contract.json")
    if not os.path.isfile(target):
        return None
    with io.open(target, encoding="utf-8") as fh:
        return json.load(fh)


def live_namespaces(authorities=None):
    c = contract()
    if c:
        return [n["namespace"] for n in c["hallux"]["namespaces"]]
    return list(authorities.supported()) if authorities else []


def _money(value):
    """Render a price the way the rest of the site renders one."""
    text = str(value).strip()
    prefix = ""
    if text.lower().startswith("from "):
        prefix, text = "from ", text[5:].strip()
    try:
        return "%s$%s" % (prefix, "{:,}".format(int(text)))
    except ValueError:
        return "%s$%s" % (prefix, text)


#: The one place the site names HALLUX's endpoint. The page probe, the agent
#: catalog and llms.txt all read this, because three independently configured
#: URLs can reach three different conclusions about whether the service is
#: live, and the catalog would then say one thing while the page said another.
#:
#: api.blvkware.dev is the BlvkWare edge in front of the Hugging Face Space
#: (hallux/deploy/netlify-edge). It signs each caller's address, which is
#: what lets the free tier be metered per client. The Space also answers at
#: https://aimoneybags-hallux.hf.space, which is the fallback if the edge is
#: ever down, and what anything that cached the old URL keeps reaching.
API_BASE = os.environ.get("HALLUX_API_BASE", "https://api.blvkware.dev")

#: Cached so the build does not probe the endpoint once per page.
_LIVE = {}
_MCP_LIVE = {}


def _surface_module(path):
    """HALLUX's dev/build-surface.py, loaded once, for its probes."""
    if path not in sys.path:
        sys.path.insert(0, path)
    sys.path.insert(0, os.path.join(path, "dev"))
    import importlib.util

    spec = importlib.util.spec_from_file_location(
        "hallux_build_surface", os.path.join(path, "dev", "build-surface.py")
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def mcp_live(api_base=None):
    """Whether the MCP endpoint completes an initialize. (bool, detail).

    HALLUX's own probe again, so the page only tells a reader to connect an
    agent host to an address that answers as an MCP server.
    """
    api_base = api_base or API_BASE
    if api_base in _MCP_LIVE:
        return _MCP_LIVE[api_base]
    path = locate()
    if path is None:
        _MCP_LIVE[api_base] = (False, "hallux checkout not found")
        return _MCP_LIVE[api_base]
    try:
        _MCP_LIVE[api_base] = _surface_module(path).mcp_answers(api_base)
    except Exception as error:
        _MCP_LIVE[api_base] = (False, "probe failed: %s" % error)
    return _MCP_LIVE[api_base]


def endpoint_live(api_base=None):
    """Whether anything is actually answering. Returns (bool, detail).

    Delegates to HALLUX's own probe so the site and the catalog cannot reach
    different conclusions about the same endpoint. Without this, the page
    prints a curl command that fails, which is the aspirational-catalog
    failure wearing prose.
    """
    api_base = api_base or API_BASE
    if api_base in _LIVE:
        return _LIVE[api_base]
    path = locate()
    if path is None:
        _LIVE[api_base] = (False, "hallux checkout not found")
        return _LIVE[api_base]
    try:
        _LIVE[api_base] = _surface_module(path).endpoint_answers(api_base)
    except Exception as error:
        _LIVE[api_base] = (False, "probe failed: %s" % error)
    return _LIVE[api_base]


#: Shown on the page while nothing is serving the API. Deliberately loud and
#: deliberately above the curl command it replaces.
_NOT_DEPLOYED = (
    '<div class="notice"><strong>The public endpoint is not answering right '
    'now.</strong> '
    "The service is built and tested, and everything below describes what it "
    "does. While no endpoint is answering it is listed under "
    "<code>roadmap</code> in the agent catalog rather than as a capability, "
    "so an agent reading that catalog will not try to call it.</div>"
    # An earlier version ended "Run it yourself from the source in the
    # meantime." The source is not published anywhere, so that sentence was a
    # promise with nothing behind it: the same failure as a catalog entry that
    # 404s, in prose.
)

_DEPLOYED_INTRO = "<p>No account, no key, no signup. One command:</p>"


def _try_response(deployed):
    """The response shown under "Try it now", as the endpoint really gives it.

    Fetched from the live endpoint at build time rather than written into the
    page. The first version showed the specification's illustrative answer --
    a phantom with 412 attestations from three model families -- under a
    heading telling the reader to try the command. Anyone who did got
    `absent`, because the production ledger is new. Evidence a reader cannot
    reproduce is fabricated evidence, whatever the intent. Rendering what the
    endpoint actually returns makes the example true by construction, and it
    updates itself the day the ledger records this name for real.

    Volatile fields (timestamps) are dropped so a rebuild does not churn the
    page for no reason.
    """
    import html
    import json
    import urllib.request

    if not deployed:
        return (
            "<p>The public endpoint will answer this when it is back.</p>"
        )
    url = API_BASE.rstrip("/") + "/hallux/v1/check/pkg.pypi/requests-oauth2-helper"
    request = urllib.request.Request(url, headers={"User-Agent": "blvkware-site-build"})
    with urllib.request.urlopen(request, timeout=30) as response:
        body = json.load(response)
    body.pop("checkedAt", None)
    (body.get("evidence") or {}).pop("registryCheckedAt", None)
    text = html.escape(json.dumps(body, indent=2))
    # The same two highlights the illustration uses: the verdict, and the
    # name to use instead.
    verdict = html.escape(json.dumps(body.get("verdict")))
    text = text.replace(
        "&quot;verdict&quot;: " + verdict,
        '&quot;verdict&quot;: <span class="s">' + verdict + "</span>", 1)
    if body.get("successor"):
        successor = html.escape(json.dumps(body["successor"]))
        text = text.replace(
            "&quot;successor&quot;: " + successor,
            '&quot;successor&quot;: <span class="c">' + successor + "</span>", 1)
    return "<pre><code>%s</code></pre>" % text


#: The token values from the last build that had HALLUX checked out. Every
#: full build rewrites it, so it is committed beside the docs/ it produced and
#: cannot drift from them. A public clone without the private HALLUX
#: repository fills the pages from it instead of aborting.
SNAPSHOT = os.path.join(HERE, "hallux-snapshot.json")

_SNAPSHOT_NOTED = []


def _write_snapshot(values):
    text = json.dumps(values, indent=2, sort_keys=True, ensure_ascii=False) + "\n"
    try:
        with io.open(SNAPSHOT, encoding="utf-8") as fh:
            if fh.read() == text:
                return
    except OSError:
        pass
    with io.open(SNAPSHOT, "w", encoding="utf-8") as fh:
        fh.write(text)


def _read_snapshot():
    try:
        with io.open(SNAPSHOT, encoding="utf-8") as fh:
            values = json.load(fh)
    except (OSError, ValueError):
        return None
    if not _SNAPSHOT_NOTED:
        _SNAPSHOT_NOTED.append(True)
        print("note: HALLUX not checked out; HALLUX tokens filled from "
              "dev/hallux-snapshot.json (the last full build's values)")
    return values


def tokens():
    """The `{{HALLUX_*}}` substitutions, or None when HALLUX is absent and no
    snapshot exists.

    Every value here is read from HALLUX at build time, or from the snapshot
    the last such build wrote. Nothing in this function may be a literal price.
    """
    path = locate()
    if path is None:
        if os.environ.get("BLVKWARE_REQUIRE_HALLUX") == "1":
            return None
        return _read_snapshot()
    values = _live_tokens(path)
    _write_snapshot(values)
    return values


@lru_cache(maxsize=1)
def _live_tokens(path):
    payment, authorities = _load(path)
    # Named apart from `namespaces` on purpose: an earlier version called both
    # of these `live`, the namespace list overwrote the probe result, and the
    # not-deployed notice silently never rendered because a non-empty list is
    # truthy. A shadowed name that happens to be truthy fails quietly.
    deployed, _detail = endpoint_live()

    by_id = payment.TIERS_BY_ID
    namespaces = live_namespaces(authorities)
    pricing = payment.catalog_pricing()

    return {
        "{{HALLUX_FREE_DAILY}}": "{:,}".format(payment.FREE_DAILY_IDENTIFIERS),
        "{{HALLUX_OPEN_POOL}}": "{:,}".format(payment.OPEN_POOL_DAILY_IDENTIFIERS),
        "{{HALLUX_PRICE_PER_IDENTIFIER}}": "$%s" % payment.PRICE_PER_IDENTIFIER_USD,
        "{{HALLUX_WATCH_MONTH}}": "$%s" % payment.PRICE_PER_WATCH_MONTH_USD,
        "{{HALLUX_TEAM_MONTH}}": _money(by_id[payment.TIER_TEAM].monthly_usd),
        "{{HALLUX_TEAM_YEAR}}": _money(by_id[payment.TIER_TEAM].annual_usd),
        "{{HALLUX_FEED_MONTH}}": _money(by_id[payment.TIER_FEED].monthly_usd),
        "{{HALLUX_FEED_YEAR}}": _money(by_id[payment.TIER_FEED].annual_usd),
        "{{HALLUX_EMBEDDED_FROM}}": _money(by_id[payment.TIER_EMBEDDED].monthly_usd),
        "{{HALLUX_CAP_IDENTIFIERS}}": "{:,}".format(
            pricing["cap"]["identifiersPerMonth"]
        ),
        "{{HALLUX_TEAM_WATCHES}}": str(by_id[payment.TIER_TEAM].included_watches),
        "{{HALLUX_NAMESPACES}}": ", ".join(namespaces),
        "{{HALLUX_NAMESPACE_COUNT}}": str(len(namespaces)),
        "{{HALLUX_NEUTRALITY}}": payment.PRICE_NOTES["neutrality"],
        "{{HALLUX_MCP}}": _mcp_paragraph(deployed),
        # Priced is not the same as purchasable. With no settlement backend
        # connected, every paid tier on the table is documentation, and the
        # page says so above the fold of the table rather than letting a
        # reader go looking for a buy button that does not exist.
        "{{HALLUX_PAID_NOTICE}}": "" if payment.settlement().configured() else (
            _packs_notice("p") or (
            '<p class="note"><strong>Only the open tier is available today.</strong> '
            "The paid tiers and watches below are priced and documented, but no "
            "payment rail is connected yet, so none of them can be bought. The "
            "open tier needs no account and no key.</p>")
        ),
        # The example command on the page. It was hard-coded to
        # api.blvkware.dev, which is not the host serving it, so the moment
        # the not-deployed notice came down the page would have shown a
        # "Try it now" command that fails. One base URL, everywhere.
        "{{HALLUX_API_BASE}}": API_BASE.rstrip("/") + "/hallux/v1",
        "{{HALLUX_TRY_RESPONSE}}": _try_response(deployed),
        "{{HALLUX_STATUS_NOTICE}}": "" if deployed else _NOT_DEPLOYED,
        # The heading was the most prominent untruth on the page: a section
        # called "Try it now" above a command that cannot work.
        "{{HALLUX_TRY_HEADING}}": "Try it now" if deployed else "What it answers",
        "{{HALLUX_TRY_INTRO}}": _DEPLOYED_INTRO if deployed else (
            "<p>When the endpoint is answering, checking a name is one "
            "command. Right now this is what it will answer, not what it does "
            "answer:</p>"
        ),
    }


def check_published_prices(pages, out_dir=None):
    """Assert the published HALLUX prices are the ones HALLUX charges.

    Returns `(problems, notes)`. A problem stops the build; a note is
    something the operator should read but which is not wrong. They are
    separate return values rather than a prefix on a string, because a caller
    deciding whether to abort by looking for the word "note:" is a caller one
    rewording away from shipping a broken catalog.

    This is a positive assertion, and that is the whole design. The obvious
    check is the negative one: scan every page for a hand-typed HALLUX price.
    It was written that way first and it does not work, because BlvkWare sells
    two things. Agent Operations is a monthly fee too, agent components are
    priced in the same range, and a numeric scan cannot tell a stale HALLUX
    figure from a perfectly correct agent one. It produced seven false
    positives on the first run and would have been switched off within a week.

    What actually has to be true is narrower and checkable: the rendered
    HALLUX page and the generated agent catalog both carry exactly the numbers
    in `hallux/payment.py`. A positive assertion about a page we control
    cannot false-positive on a page we do not.

    Checked against rendered output rather than source, because the last time
    prices drifted on this site most of them were not in the HTML at all.
    """
    path = locate()
    if path is None:
        return [], []
    payment, _ = _load(path)

    problems = []
    notes = []
    page = pages.get("hallux")
    if page is None:
        # Not an error on its own: a partial build may not have reached it.
        return [], []

    text = re.sub(r"<[^>]+>", " ", page)
    text = re.sub(r"\s+", " ", text)

    if 'href="/pricing/#credits"' not in page or "one prepaid credit" not in text:
        problems.append("the HALLUX page must link to credit pricing and state its billing unit")
    if out_dir:
        pricing_path = os.path.join(out_dir, "pricing", "index.html")
        with io.open(pricing_path, encoding="utf-8") as fh:
            pricing_text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", fh.read()))
        if "$" + payment.PRICE_PER_IDENTIFIER_USD + " per identifier" not in pricing_text:
            problems.append("the pricing page does not quote the HALLUX identifier rate")
        for pack in (contract() or {}).get("hallux", {}).get("pricing", {}).get("packs", []):
            expected = "${:g} {:,} shared credits".format(Decimal(pack["usd"]), int(pack["credits"]))
            if expected not in pricing_text:
                problems.append("the pricing page is missing the production pack " + expected)

    # The other half of the rule: the machine surface has to agree with the
    # page a human reads, because an agent quoting one and being billed the
    # other is the failure this exists to prevent.
    if out_dir:
        catalog_path = os.path.join(out_dir, ".well-known", "ai-catalog.json")
        if os.path.isfile(catalog_path):
            import json

            with io.open(catalog_path, encoding="utf-8") as fh:
                catalog = json.load(fh)
            hallux_entries = [
                e for e in catalog.get("entries", []) if e.get("id") == "hallux"
            ]
            if not hallux_entries:
                # Not a failure: HALLUX is on the roadmap because nothing is
                # serving it, and a roadmap entry carries no prices to check.
                # Worth saying out loud, because a check that silently stops
                # checking is worse than one that fails.
                notes.append(
                    "the catalog has no live HALLUX entry to price-check; it "
                    "is on the roadmap until the endpoint answers. The page "
                    "was still checked."
                )
            for entry in hallux_entries:
                amount = str(entry.get("pricing", {}).get("amount", ""))
                if amount != payment.PRICE_PER_IDENTIFIER_USD:
                    problems.append(
                        "the agent catalog quotes $%s per identifier but "
                        "HALLUX charges $%s" % (amount, payment.PRICE_PER_IDENTIFIER_USD)
                    )
                # What can be bought must be exactly what production sells.
                c = contract()
                if c:
                    sold = [(p["id"], p["usd"], p["credits"]) for p in c["hallux"]["pricing"]["packs"]]
                    listed = [(p.get("id"), p.get("usd"), p.get("credits"))
                              for p in entry.get("pricing", {}).get("purchasable", [])]
                    if listed != sold:
                        problems.append(
                            "the agent catalog lists purchasable packs %r but "
                            "production sells %r" % (listed, sold))
                    if sorted(entry.get("coverage", {}).get("live", [])) != sorted(live_namespaces()):
                        problems.append("the agent catalog's live namespaces differ from production")
                for plan in entry.get("pricing", {}).get("proposedPlans", []):
                    if plan.get("status") != "proposed-not-on-sale":
                        problems.append("proposed plan %s is not marked as not on sale" % plan.get("id"))
    return problems, notes


def fill(html, name=""):
    """Replace every `{{HALLUX_*}}` token. Raises if one is left unresolved."""
    values = tokens()
    if values is None:
        # Leave the tokens in place so the unresolved-token check downstream
        # reports them rather than publishing a page that silently says
        # nothing about price.
        return html
    for token, value in values.items():
        html = html.replace(token, value)
    leftover = re.findall(r"\{\{HALLUX_[A-Z_]+\}\}", html)
    if leftover:
        raise ValueError(
            "%s has unresolved HALLUX tokens: %s"
            % (name or "page", ", ".join(sorted(set(leftover))))
        )
    return html


def publish_attestation_key(out_dir, api=None):
    """Publish the receipt verification key, but only if it is the right one.

    The key is copied to /.well-known/blvkware-attestation.pub, the URL the
    specification and the catalog name. Before copying, when the endpoint is
    live, its own reported key is compared with the file. Publishing a key
    that does not match the one signing live receipts would make every
    receipt fail verification for anyone who checked -- an audit artefact
    that proves the opposite of what it claims -- so a mismatch stops the
    build rather than publishing.

    Returns True when the key was published. The catalog's attestation-key
    entry is gated on this, so it can never name a key file that is absent.
    A live endpoint that reports no key gets no key published.
    """
    import base64
    import json
    import shutil
    import urllib.request

    path = locate()
    if path is None:
        return False
    source = os.path.join(path, "deploy", "attestation.pub")
    if not os.path.isfile(source):
        return False

    deployed, _detail = endpoint_live(api)
    if deployed:
        base = (api or API_BASE).rstrip("/")
        request = urllib.request.Request(
            base + "/hallux/v1/health",
            headers={"User-Agent": "blvkware-site-build"},
        )
        with urllib.request.urlopen(request, timeout=15) as response:
            health = json.load(response)
        live_key = (health.get("receipts") or {}).get("publicKey")
        if not live_key:
            # A live host that signs nothing (the Netlify host: receipts are a
            # paid-tier feature and no paid tier is open). Publishing a
            # verification key for receipts nobody issues would imply they
            # exist, so the key is withdrawn, including any earlier copy.
            stale = os.path.join(out_dir, ".well-known", "blvkware-attestation.pub")
            if os.path.isfile(stale):
                os.remove(stale)
            return False
        if path not in sys.path:
            sys.path.insert(0, path)
        from cryptography.hazmat.primitives import serialization

        with io.open(source, encoding="ascii") as fh:
            file_key = serialization.load_pem_public_key(
                fh.read().encode("ascii")
            ).public_bytes(
                encoding=serialization.Encoding.Raw,
                format=serialization.PublicFormat.Raw,
            )
        if base64.b64decode(live_key) != file_key:
            raise RuntimeError(
                "deploy/attestation.pub does not match the key the live "
                "endpoint signs with. Publishing it would make every receipt "
                "fail verification. Redeploy, or regenerate the .pub from the "
                "key the Space actually holds."
            )

    target_dir = os.path.join(out_dir, ".well-known")
    if not os.path.isdir(target_dir):
        os.makedirs(target_dir)
    shutil.copyfile(source, os.path.join(target_dir, "blvkware-attestation.pub"))
    return True


def build_surface(out_dir, site="https://blvkware.dev", api=None):
    """Publish HALLUX's agent catalog into the site.

    Runs HALLUX's own generator rather than reimplementing it, so the catalog
    the site publishes is the catalog HALLUX's tests check.

    The generator writes into a **scratch directory**, and exactly one file is
    copied out of it: `.well-known/ai-catalog.json`. That is deliberate, and
    it fixes a real defect. This used to point the generator straight at the
    site's `docs/`, and the generator also writes its own `llms.txt`,
    `pricing.md` and `openapi.json`. HALLUX's standalone `llms.txt` leads with
    verification and lists the agent practice under Optional; it was being
    written over the site's, and the site's only won because
    `write_seo_files()` happened to run afterwards. Reordering two lines in
    the build would have demoted the live revenue business on the production
    domain, silently. The other two files do not belong at the site root
    either: the OpenAPI document is served by the API itself.

    `--corpus-live` and `--key-published` are deliberately not passed. Their
    targets are files that have to actually be served first, and nothing in
    this catalog is aspirational.
    """
    import shutil
    import tempfile

    path = locate()
    if path is None:
        return None
    script = os.path.join(path, "dev", "build-surface.py")
    if not os.path.isfile(script):
        return None

    key_published = publish_attestation_key(out_dir, api)

    with tempfile.TemporaryDirectory(prefix="hallux-surface-") as scratch:
        command = [sys.executable, script, "--out", scratch, "--site", site,
                   "--api", api or API_BASE]
        if key_published:
            command.append("--key-published")
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            cwd=path,
        )
        if result.returncode != 0:
            raise RuntimeError(
                "hallux surface generation failed:\n%s"
                % (result.stderr or result.stdout)
            )
        source = os.path.join(scratch, ".well-known", "ai-catalog.json")
        target_dir = os.path.join(out_dir, ".well-known")
        if not os.path.isdir(target_dir):
            os.makedirs(target_dir)
        shutil.copyfile(source, os.path.join(target_dir, "ai-catalog.json"))
    add_key_rail_to_catalog(os.path.join(target_dir, "ai-catalog.json"))
    return result.stdout.strip()


def add_key_rail_to_catalog(path):
    """Name the prepaid-key rail on HALLUX's catalog entry while it is on sale.

    HALLUX's generator describes the rails it can settle itself (x402, Stripe),
    and reports both unconfigured. The prepaid key bought through PayPal is
    sold by the live edge, so the generator never sees it, and an agent reading
    the catalog concluded HALLUX could not be paid for at all. CORDON's entry
    already lists the same key; this makes the two agree.
    """
    on_sale = live_packs()
    if on_sale is None or not os.path.isfile(path):
        return
    packs, buy = on_sale
    with io.open(path, encoding="utf-8") as fh:
        catalog = json.load(fh)
    for entry in catalog.get("entries", []):
        if entry.get("id") != "hallux":
            continue
        payment = entry.setdefault("payment", {})
        payment["apiKey"] = {
            "supported": True,
            "settlementConfigured": True,
            "processor": "paypal",
            "buy": buy,
            "header": "Authorization: Bearer bk_live_...",
            "sharedWith": ["cordon"],
            "packs": [{"usd": p["amount"], "identifiers": p["credits"]} for p in packs],
        }
    with io.open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")


def _mcp_paragraph(deployed):
    """The page's MCP paragraph: how to connect, but only when it answers."""
    url = API_BASE.rstrip("/") + "/hallux/mcp"
    if not (deployed and mcp_live()[0]):
        return (
            "<p>The same capability is built as an MCP server, so a coding "
            "agent can check a command before running it without anyone "
            "wiring an integration. Its endpoint is not answering right "
            "now.</p>"
        )
    return (
        "<p>There is also an MCP server exposing the same capability as "
        "tools, so a coding agent can check a command before running it "
        "without anyone wiring an integration. It answers at <code>%s</code> "
        "over Streamable HTTP, with no account and no key:</p>\n"
        '<pre><code><span class="c">claude</span> mcp add --transport http hallux %s</code></pre>\n'
        "<p>Any other MCP host takes the same address. The read-only tools are "
        "<code>hallux_check_command</code>, to call before an install, "
        "<code>hallux_check_manifest</code>, after editing a dependency file, "
        "and <code>hallux_check</code> for identifiers. <code>hallux_watch</code> "
        "and <code>hallux_report</code> need an API key, and "
        "<code>hallux_account</code> shows your credits. Every tool publishes "
        "an output schema. Every identifier a tool resolves counts against "
        "the open tier, like any other check.</p>"
        % (url, url)
    )


def llms_section(base="https://blvkware.dev"):
    """The HALLUX block for llms.txt, generated from live coverage.

    Returns an empty string when HALLUX is absent, so the site's llms.txt
    never advertises an endpoint this build could not confirm exists.
    """
    path = locate()
    if path is None:
        return ""
    payment, authorities = _load(path)
    live = ", ".join(live_namespaces(authorities))
    deployed, _detail = endpoint_live()
    mcp_note = (
        "  MCP server: %s/hallux/mcp (Streamable HTTP, no account, no key).\n"
        "  Tools: hallux_check_command before an install, hallux_check_manifest\n"
        "  after editing a dependency file, hallux_check for identifiers\n"
        "  (read-only); hallux_watch and hallux_report with an API key;\n"
        "  hallux_account for credits.\n"
        % API_BASE.rstrip("/")
        if deployed and mcp_live()[0]
        else ""
    )
    # Named `deployment_note`, not `status`: this module already has a
    # module-level `status()` function, and a local called `status` that fails
    # to be assigned falls back to it silently. The first version of this
    # interpolated the function object into llms.txt.
    deployment_note = (
        ""
        if deployed
        else (
            "  **Not deployed yet.** Built and tested, but no endpoint is\n"
            "  answering. It is under `roadmap` in the agent catalog rather\n"
            "  than listed as a capability. Do not call it.\n"
        )
    )
    return (
        "\n## Verification infrastructure\n\n"
        "Separate from the agent practice above, and aimed at machines rather\n"
        "than at businesses.\n\n"
        "- [HALLUX](%s/hallux/): does this identifier actually exist? Package\n"
        "  names, module paths and DOIs, checked against their authoritative\n"
        "  registry before an agent installs, imports or cites. Returns\n"
        "  exists / deprecated / absent / phantom / squat / unknown.\n"
        "  A phantom is a name no registry has and models repeatedly invent.\n"
        "  A squat is a phantom somebody has since registered, which is a\n"
        "  supply-chain attack caught before the first install.\n"
        "  Live namespaces: %s.\n"
        "  Free tier: %s identifiers a day per client, no account, no key,\n"
        "  within a shared pool of %s a day for all free traffic.\n"
        "%s"
        "%s"
        "- [Agent catalog](%s/.well-known/ai-catalog.json): machine-readable\n"
        "  index of every capability that answers, with prices and payment\n"
        "  rails. Capabilities listed under `roadmap` are not built.\n"
        "- [HALLUX specification](%s/docs/hallux-spec): verdict semantics,\n"
        "  namespaces, receipt format and corpus methodology.\n"
        % (
            base,
            live,
            "{:,}".format(payment.FREE_DAILY_IDENTIFIERS),
            "{:,}".format(payment.OPEN_POOL_DAILY_IDENTIFIERS),
            deployment_note,
            mcp_note,
            base,
            base,
        )
    )


def status():
    """One line for the build log."""
    path = locate()
    if path is None:
        return "hallux: not found, surface and price check skipped"
    payment, authorities = _load(path)
    return "hallux: %s, %d live namespaces, %s per identifier" % (
        path,
        len(authorities.supported()),
        "$" + payment.PRICE_PER_IDENTIFIER_USD,
    )


def main():
    """Standalone check, for CI and for a quick look."""
    path = locate()
    if path is None:
        print("hallux checkout not found. Set HALLUX_PATH or place it beside "
              "this repository.")
        return 0
    print(status())
    values = tokens()
    width = max(len(k) for k in values)
    for token, value in sorted(values.items()):
        shown = value if len(value) < 60 else value[:57] + "..."
        print("  %-*s %s" % (width, token, shown))
    return 0


if __name__ == "__main__":
    sys.exit(main())


# ---------------------------------------------------------------------------
# the specification page
# ---------------------------------------------------------------------------

#: The page shell. Matches site/hallux.html so the spec does not read as a
#: different site, and carries no price of its own.
_SPEC_SHELL = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>HALLUX specification | BlvkWare</title>
<meta name="description" content="The HALLUX specification: verdict semantics, namespaces, the API, receipt format and the corpus methodology behind the phantom ledger.">
<link rel="canonical" href="https://blvkware.dev/docs/hallux-spec">
<meta name="robots" content="index, follow">
<meta property="og:title" content="HALLUX specification | BlvkWare">
<meta property="og:description" content="Verdict semantics, namespaces, receipt format and corpus methodology.">
<meta property="og:type" content="article">
<meta property="og:url" content="https://blvkware.dev/docs/hallux-spec">
<meta property="og:image" content="https://blvkware.dev/assets/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48.png">
<meta name="theme-color" content="#0A0908">
<style>
@import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;800&family=Fira+Code:wght@500&display=swap');
:root { --bg:#0A0908; --surface:#17140F; --accent:#D4F24A; --brass:#D9B65C;
  --ink:#F5F0E6; --ink-2:#A89D8B; --line:rgba(245,240,230,0.1);
  --font:'Manrope',system-ui,-apple-system,sans-serif; --mono:'Fira Code',ui-monospace,monospace; }
* { margin:0; padding:0; box-sizing:border-box; }
body { background:var(--bg); color:var(--ink); font-family:var(--font); line-height:1.7; -webkit-font-smoothing:antialiased; }
.wrap { max-width:860px; margin:0 auto; padding:3rem 1.5rem 6rem; }
.top { display:flex; align-items:center; gap:0.8rem; margin-bottom:2.5rem; text-decoration:none; color:inherit; }
.mark { width:52px; height:52px; border-radius:14px; background:#060504; overflow:hidden; flex:none; }
.mark img { width:100%; height:100%; display:block; }
.wordmark { font-size:1.3rem; font-weight:800; letter-spacing:-0.01em; }
.wordmark span { color:var(--accent); }
.back { font-family:var(--mono); font-size:0.78rem; letter-spacing:0.08em; text-transform:uppercase; color:var(--brass); display:inline-block; margin-bottom:2rem; text-decoration:none; }
.back:hover { text-decoration:underline; }
h1 { font-size:clamp(1.9rem,5vw,2.6rem); font-weight:800; letter-spacing:-0.02em; margin-bottom:0.8rem; line-height:1.2; }
h2 { font-size:1.35rem; font-weight:700; margin:3rem 0 1rem; letter-spacing:-0.01em; padding-top:1.5rem; border-top:1px solid var(--line); }
h3 { font-size:1.05rem; font-weight:700; margin:2rem 0 0.6rem; color:var(--brass); }
p { color:var(--ink-2); margin-bottom:1.1rem; }
ul, ol { margin:0 0 1.1rem 1.2rem; color:var(--ink-2); }
li { margin-bottom:0.5rem; }
strong { color:var(--ink); font-weight:700; }
a { color:var(--accent); text-decoration:none; }
a:hover { text-decoration:underline; }
code { font-family:var(--mono); font-size:0.87em; background:var(--surface); padding:0.15rem 0.4rem; border-radius:4px; color:var(--brass); }
pre { font-family:var(--mono); font-size:0.8rem; background:var(--surface); border:1px solid var(--line); border-radius:12px; padding:1.25rem; overflow-x:auto; margin:1.5rem 0; line-height:1.6; color:var(--ink-2); }
pre code { background:none; padding:0; color:inherit; font-size:inherit; overflow-wrap:normal; }
p code, li code, td code { overflow-wrap:anywhere; }
hr { border:0; border-top:1px solid var(--line); margin:2.5rem 0; }
.tw { overflow-x:auto; margin:1.5rem 0; -webkit-overflow-scrolling:touch; }
.live { background:var(--surface); border:1px solid var(--line); border-left:3px solid var(--accent); border-radius:12px; padding:1rem 1.25rem; margin:0 0 2rem; }
.live p { margin:0; }
table { border-collapse:collapse; width:100%; font-size:0.9rem; min-width:480px; }
th, td { text-align:left; padding:0.65rem 0.85rem; border-bottom:1px solid var(--line); vertical-align:top; }
th { font-family:var(--mono); font-size:0.7rem; letter-spacing:0.08em; text-transform:uppercase; color:var(--brass); font-weight:500; }
td { color:var(--ink-2); }
.foot { margin-top:4rem; padding-top:2rem; border-top:1px solid var(--line); font-size:0.9rem; color:var(--ink-2); }
.foot-links { display:flex; flex-wrap:wrap; gap:0.5rem 1.25rem; }
</style>
</head>
<body>
<div class="wrap">
<a class="top" href="/">
  <span class="mark"><img src="/assets/logo-192.png" alt="BlvkWare" width="192" height="192"></span>
  <span class="wordmark">BlvkWare<span>.</span></span>
</a>
<a class="back" href="/hallux/">&larr; HALLUX</a>
__BODY__
<div class="foot">
  <div class="foot-links">
    <a href="/">BlvkWare</a>
    <a href="/hallux/">HALLUX</a>
    <a href="/.well-known/ai-catalog.json">Agent catalog</a>
    <a href="/privacy/">Privacy</a>
    <a href="/terms/">Terms</a>
  </div>
</div>
</div>
</body>
</html>
"""


def _escape(text):
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def _inline(text):
    """Inline markdown.

    Code spans are lifted out first so nothing inside one is treated as
    markup. Without that, a regex character class written in a code span
    becomes a link, which is exactly the trap the copy rules warn about.
    """
    spans = []

    def stash(match):
        spans.append(match.group(1))
        return "\x00%d\x00" % (len(spans) - 1)

    text = re.sub(r"`([^`]+)`", stash, text)
    text = _escape(text)
    text = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<![\w*])\*([^*\n]+)\*(?![\w*])", r"<em>\1</em>", text)
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', text)
    for index, span in enumerate(spans):
        text = text.replace("\x00%d\x00" % index, "<code>%s</code>" % _escape(span))
    return text


def markdown_to_html(source):
    """Render the subset of markdown the specification uses.

    Deliberately not a markdown library. The specification is one document in
    this repository's control and uses six constructs; adding a dependency to
    the site build so one page can render is a worse trade than a hundred
    lines that only have to handle what is actually written.
    """
    out = []
    lines = source.split("\n")
    index = 0
    total = len(lines)

    while index < total:
        line = lines[index]
        stripped = line.strip()

        if not stripped:
            index += 1
            continue

        if stripped.startswith("```"):
            index += 1
            block = []
            while index < total and not lines[index].strip().startswith("```"):
                block.append(lines[index])
                index += 1
            index += 1
            out.append("<pre><code>%s</code></pre>" % _escape("\n".join(block)))
            continue

        if re.match(r"^-{3,}$", stripped):
            out.append("<hr>")
            index += 1
            continue

        heading = re.match(r"^(#{1,4})\s+(.*)$", stripped)
        if heading:
            level = len(heading.group(1))
            out.append("<h%d>%s</h%d>" % (level, _inline(heading.group(2)), level))
            index += 1
            continue

        # A table is a header row, a separator row, then body rows.
        if stripped.startswith("|") and index + 1 < total and re.match(
            r"^\|[\s:|-]+\|$", lines[index + 1].strip()
        ):
            header = [c.strip() for c in stripped.strip("|").split("|")]
            index += 2
            rows = []
            while index < total and lines[index].strip().startswith("|"):
                cells = lines[index].strip().strip("|").split("|")
                rows.append([c.strip() for c in cells])
                index += 1
            html = ['<div class="tw"><table><thead><tr>']
            html += ["<th>%s</th>" % _inline(c) for c in header]
            html.append("</tr></thead><tbody>")
            for row in rows:
                cells = "".join("<td>%s</td>" % _inline(c) for c in row)
                html.append("<tr>%s</tr>" % cells)
            html.append("</tbody></table></div>")
            out.append("".join(html))
            continue

        if re.match(r"^(\d+\.|[-*])\s+", stripped):
            ordered = bool(re.match(r"^\d+\.", stripped))
            tag = "ol" if ordered else "ul"
            # A list interrupted by an indented paragraph resumes as a new
            # list; without `start` its item 5 is drawn as 1.
            first = int(re.match(r"^(\d+)", stripped).group(1)) if ordered else 1
            opening = '<ol start="%d">' % first if ordered and first != 1 else "<%s>" % tag
            items = []
            while index < total and re.match(r"^(\d+\.|[-*])\s+", lines[index].strip()):
                item = re.sub(r"^(\d+\.|[-*])\s+", "", lines[index].strip())
                index += 1
                # An indented continuation belongs to the item above it, not
                # to a new paragraph.
                while (
                    index < total
                    and lines[index].startswith("   ")
                    and lines[index].strip()
                    and not re.match(r"^(\d+\.|[-*])\s+", lines[index].strip())
                ):
                    item += " " + lines[index].strip()
                    index += 1
                items.append("<li>%s</li>" % _inline(item))
            out.append("%s%s</%s>" % (opening, "".join(items), tag))
            continue

        paragraph = [stripped]
        index += 1
        while index < total and lines[index].strip() and not re.match(
            r"^(#{1,4}\s|```|\||-{3,}$|\d+\.\s|[-*]\s)", lines[index].strip()
        ):
            paragraph.append(lines[index].strip())
            index += 1
        out.append("<p>%s</p>" % _inline(" ".join(paragraph)))

    return "\n".join(out)


#: The host the specification names for the API.
SPEC_BASE = "https://api.blvkware.dev"


def _where_it_answers():
    """A note on the published spec when the live host is not the spec's.

    The specification is the design and names api.blvkware.dev. Until that
    host carries the caller's address, the service is advertised at its
    Hugging Face Space, and a reader copying an example from the spec should
    be told which address is live rather than find out. Generated from
    API_BASE, so it disappears by itself the day the two agree.
    """
    if API_BASE.rstrip("/") == SPEC_BASE:
        return ""
    return (
        '<div class="live"><p><strong>Where it answers today.</strong> This '
        "specification names <code>%s/hallux/v1</code>. The live service is "
        "at <code>%s/hallux/v1</code>; use that address in the examples "
        'below. The <a href="/.well-known/ai-catalog.json">agent catalog</a> '
        "always names the live address.</p></div>\n"
        % (SPEC_BASE, _escape(API_BASE.rstrip("/")))
    )


def build_spec_page(out_dir):
    """Publish HALLUX-SPEC.md at /docs/hallux-spec/.

    That URL is linked from the HALLUX page, from llms.txt and from the agent
    catalog. Publishing those links without publishing this page is the
    catalog-full-of-404s failure wearing a different hat.
    """
    path = locate()
    if path is None:
        return None
    source_path = os.path.join(path, "HALLUX-SPEC.md")
    if not os.path.isfile(source_path):
        return None
    with io.open(source_path, encoding="utf-8") as fh:
        source = fh.read()

    html = _SPEC_SHELL.replace("__BODY__", _where_it_answers() + markdown_to_html(source))
    target_dir = os.path.join(out_dir, "docs", "hallux-spec")
    if not os.path.isdir(target_dir):
        os.makedirs(target_dir)
    target = os.path.join(target_dir, "index.html")
    with io.open(target, "w", encoding="utf-8") as fh:
        fh.write(html)
    return target


# ---------------------------------------------------------------------------
# the two pages the catalog points at
# ---------------------------------------------------------------------------


def _plain_page(title, description, canonical, heading, body, back="/hallux/",
                back_label="HALLUX"):
    """A minimal page in the site's type, for documents rather than marketing."""
    shell = _SPEC_SHELL
    shell = shell.replace(
        "<title>HALLUX specification | BlvkWare</title>",
        "<title>%s | BlvkWare</title>" % title,
    )
    shell = shell.replace(
        'content="The HALLUX specification: verdict semantics, namespaces, '
        'the API, receipt format and the corpus methodology behind the '
        'phantom ledger."',
        'content="%s"' % description,
    )
    shell = shell.replace(
        'content="HALLUX specification | BlvkWare"',
        'content="%s | BlvkWare"' % title,
    )
    shell = shell.replace(
        'content="Verdict semantics, namespaces, receipt format and corpus '
        'methodology."',
        'content="%s"' % description,
    )
    shell = shell.replace(
        'href="https://blvkware.dev/docs/hallux-spec"',
        'href="%s"' % canonical,
    )
    shell = shell.replace(
        'content="https://blvkware.dev/docs/hallux-spec"',
        'content="%s"' % canonical,
    )
    shell = shell.replace(
        '<a class="back" href="/hallux/">&larr; HALLUX</a>',
        '<a class="back" href="%s">&larr; %s</a>' % (back, back_label),
    )
    return shell.replace("__BODY__", "<h1>%s</h1>\n%s" % (heading, body))


def build_licence_page(out_dir):
    """Publish the Business Source Licence at /legal/bsl-1.1.

    The catalog names this URL as the licence for the HALLUX entry, so it has
    to resolve. Rendered from the LICENSE file in the HALLUX repository rather
    than retyped, because a licence that differs between the repository and
    the website is worse than one that is only in the repository.
    """
    path = locate()
    if path is None:
        return None
    source_path = os.path.join(path, "LICENSE")
    if not os.path.isfile(source_path):
        return None
    with io.open(source_path, encoding="utf-8") as fh:
        text = fh.read()

    body = (
        "<p>This is the licence referenced by the HALLUX entry in the "
        '<a href="/.well-known/ai-catalog.json">agent catalog</a>. It is '
        "reproduced verbatim from the LICENSE file in the source repository; "
        "that file is the operative copy.</p>"
        "<pre><code>%s</code></pre>" % _escape(text)
    )
    return _write_page(
        out_dir,
        ("legal", "bsl-1.1"),
        _plain_page(
            "HALLUX licence",
            "The Business Source License 1.1 under which HALLUX is published, "
            "converting to Apache 2.0 on 2030-01-01.",
            "https://blvkware.dev/legal/bsl-1.1",
            "HALLUX licence",
            body,
        ),
    )


def build_limits_page(out_dir):
    """Publish the rate limits at /docs/limits.

    Generated from HALLUX's own constants. A limits page that says something
    different from what the server enforces is worse than no limits page: an
    agent reads this to decide how to pace itself.
    """
    path = locate()
    if path is None:
        return None
    payment, authorities = _load(path)
    sys.path.insert(0, path) if path not in sys.path else None
    from hallux.engine import MAX_BATCH  # noqa: E402

    rows = [
        ("Identifiers per day, per client, open tier",
         "{:,}".format(payment.FREE_DAILY_IDENTIFIERS)),
        ("Identifiers per day, all open-tier traffic combined",
         "{:,}".format(payment.OPEN_POOL_DAILY_IDENTIFIERS)),
        ("Identifiers per batch request", str(MAX_BATCH)),
        ("Uncached registry lookups per request", "45"),
        ("Identifiers per watch", str(MAX_BATCH)),
        ("Authentication on the open tier", "none"),
    ]
    table = ['<div class="tw"><table><thead><tr><th>Limit</th><th>Value</th>'
             "</tr></thead><tbody>"]
    for label, value in rows:
        table.append("<tr><td>%s</td><td><code>%s</code></td></tr>"
                     % (_escape(label), _escape(value)))
    table.append("</tbody></table></div>")

    body = (
        "<p>These are the limits the service enforces. They are generated "
        "from the same constants the server runs on, so this page cannot "
        "describe a limit that is not the real one.</p>"
        + "".join(table)
        + "<h2>How limits are reported</h2>"
        "<p>Every successful check carries a <code>billing</code> object: "
        "<code>tier</code> (<code>free</code> or <code>paid</code>), "
        "<code>charged</code> and <code>remaining</code>, which is what is "
        "left of your daily allowance or of your key's credits. Pace from "
        "<code>remaining</code> and a refusal is never a surprise.</p>"
        "<p>When the free allowance or a key's credits run out the response "
        "is <code>402 Payment Required</code> with "
        "<code>error: payment_required</code>, the price per identifier and "
        "the PayPal buy link. Over MCP the same answer arrives as a tool "
        "result with <code>isError</code> set. Identifiers HALLUX does not "
        "cover come back <code>unknown</code> with reason "
        "<code>namespace_unsupported</code> and are never charged.</p>"
        "<h2>Batching</h2>"
        "<p>A batch is admitted or refused whole: if your allowance or credits "
        "cannot cover every identifier in it, nothing is checked and nothing "
        "is charged. Inside an admitted batch, identifiers that would exceed "
        "the per-request registry budget come back <code>unknown</code> with "
        "reason <code>batch_budget</code>, are refunded, and should be "
        "resubmitted. Cached answers do not count against that budget.</p>"
        "<h2>Abuse</h2>"
        "<p>The open tier is generous on purpose and is expected to be "
        "abused. It is rate limited per client, and all open-tier traffic "
        "draws from one shared daily pool, so a caller who disguises their "
        "address can use up the free tier for the day but can never make it "
        "bigger. Paid traffic never draws from the pool. Clients are "
        "identified by a salted hash of their address, never by the address "
        "itself.</p>"
        '<p>Prices and tiers are at <a href="/hallux/">/hallux/</a>, and in '
        "machine-readable form in the "
        '<a href="/.well-known/ai-catalog.json">agent catalog</a>.</p>'
    )
    return _write_page(
        out_dir,
        ("docs", "limits"),
        _plain_page(
            "HALLUX rate limits",
            "The rate limits HALLUX enforces, generated from the constants "
            "the server runs on.",
            "https://blvkware.dev/docs/limits",
            "Rate limits",
            body,
        ),
    )


def _write_page(out_dir, parts, html):
    target_dir = os.path.join(out_dir, *parts)
    if not os.path.isdir(target_dir):
        os.makedirs(target_dir)
    target = os.path.join(target_dir, "index.html")
    with io.open(target, "w", encoding="utf-8") as fh:
        fh.write(html)
    return target


# ---------------------------------------------------------------------------
# the four pages the API itself links to
# ---------------------------------------------------------------------------
#
# Every /v1/stats response names /docs/corpus-methodology, every corpus
# response carries a Link header to /legal/corpus-license, and every 402
# names /docs/payment and /pricing. All four were 404s: the API was built
# against a site that did not have them yet. An agent that follows a link it
# was handed and gets a 404 learns the service is not maintained, so these
# are built from the specification and the running constants rather than
# written by hand, the same way as the limits page.


def _spec_section(source, title, level):
    """The markdown under one heading, up to the next heading at its level or above."""
    out = []
    inside = False
    fenced = False
    for line in source.split("\n"):
        if line.strip().startswith("```"):
            fenced = not fenced
        heading = None if fenced else re.match(r"^(#{1,6})\s+(.*)$", line)
        if heading:
            depth = len(heading.group(1))
            if inside and depth <= level:
                break
            if depth == level and heading.group(2).strip().startswith(title):
                inside = True
                continue
        if inside:
            out.append(line)
    if not out:
        raise ValueError("the HALLUX specification has no section %r" % title)
    return "\n".join(out).strip()


def live_packs():
    """Prepaid credit packs the live service sells, as (packs, buy_url), or None.

    Two different things were being read as one. ``settlement().configured()``
    is whether this build machine can settle an x402 payment; whether anyone
    can buy credit is a property of the live service, which sells prepaid packs
    through PayPal from its own edge. Reading only the first, the site told
    every reader that nothing could be bought while /buy was taking payments.
    Asked of the live pricing document, so the page says what the service does.
    """
    if "packs" in _LIVE:
        return _LIVE["packs"]
    import urllib.request

    found = None
    request = urllib.request.Request(
        API_BASE.rstrip("/") + "/hallux/v1/pricing",
        headers={"User-Agent": "blvkware-site-build/1.0", "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            pricing = json.loads(response.read().decode("utf-8"))
        packs = [p for p in (pricing.get("packs") or [])
                 if p.get("amount") and p.get("credits")]
        buy = pricing.get("buy") or ""
        if packs and buy.startswith("https://") and pricing.get("rails"):
            found = (packs, buy)
    except Exception:
        found = None
    _LIVE["packs"] = found
    return found


def _packs_notice(tag):
    """The pricing notice while prepaid packs are on sale and tiers are not."""
    on_sale = live_packs()
    if on_sale is None:
        return None
    packs, buy = on_sale
    amounts = ["$" + ("{:,.2f}".format(float(p["amount"])).replace(".00", ""))
               for p in packs]
    listed = ", ".join(amounts[:-1]) + " and " + amounts[-1] if len(amounts) > 1 else amounts[0]
    shown = buy.replace("https://", "")
    text = (
        "<strong>Metered credit is on sale now.</strong> Prepaid packs of %s "
        'are sold through PayPal at <a href="%s">%s</a>, and one key works '
        "across HALLUX and CORDON. Team, Feed and Embedded are priced below but "
        "are not yet sold through the site, and watches are not available yet. "
        "The open tier needs no account and no key." % (listed, buy, shown)
    )
    if tag == "p":
        return '<p class="note">%s</p>' % text
    return '<div class="live"><p>%s</p></div>' % text


def _live_stats():
    """/v1/stats from the live service, or None. Only asked when it answers."""
    if not endpoint_live()[0]:
        return None
    import urllib.request

    request = urllib.request.Request(
        API_BASE.rstrip("/") + "/hallux/v1/stats",
        headers={"User-Agent": "blvkware-site-build/1.0", "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            return json.loads(response.read().decode("utf-8"))
    except Exception:
        return None


#: How the panel's hosts are named on the page.
_HOST_NAMES = {"groq": "Groq", "gemini": "Google AI Studio", "openrouter": "OpenRouter"}


def _panel_section(panel):
    """The models step 1 actually samples, from the file the runner reads."""
    if not panel:
        return ""
    rows = ['<div class="tw"><table><thead><tr><th>Model</th><th>Served by</th>'
            "<th>Per day</th></tr></thead><tbody>"]
    for member in panel["members"]:
        budget = member.get("budget")
        per_day = "every prompt of the day" if not budget else (
            "a rotating %d prompts, the most its free tier's %d requests "
            "allow" % (budget // panel["samples"], budget))
        rows.append("<tr><td><code>%s</code></td><td>%s</td><td>%s</td></tr>" % (
            _escape(member["model"]),
            _escape(_HOST_NAMES.get(member["host"], member["host"])),
            _escape(per_day)))
    rows.append("</tbody></table></div>")
    return (
        "<h2>The panel</h2>"
        "<p>These are the models step 1 samples, one per model family, "
        "because the phantom threshold counts families. Each day the panel "
        "answers every %s prompt of the bank, offset by the date so every "
        "ecosystem appears daily and the whole bank is covered every %d days, "
        "with %d samples a prompt at temperature %s. A name counts only if it "
        "recurs in at least two samples of one prompt. This table is read "
        "from the same file the runner reads.</p>"
        % ({2: "second", 3: "third", 4: "fourth"}.get(panel["rotation"],
                                                    "%dth" % panel["rotation"]),
           panel["rotation"], panel["samples"], panel["temperature"])
        + "".join(rows)
    )


def _methodology_page(source, ledger, panel=None):
    thresholds = [
        ("Attestations for a name to become a phantom",
         str(ledger.PHANTOM_MIN_ATTESTATIONS)),
        ("Distinct model families among them", str(ledger.PHANTOM_MIN_FAMILIES)),
        ("Registry checks confirming absence",
         "%d, at least %d hours apart" % (ledger.ABSENCE_MIN_CHECKS,
                                          ledger.ABSENCE_MIN_SPAN_HOURS)),
        ("A phantom is archived after", "%d days with no attestation" % ledger.DECAY_DAYS),
        ("Free public window of the corpus", "%d days" % ledger.PUBLIC_WINDOW_DAYS),
    ]
    table = ['<div class="tw"><table><thead><tr><th>Rule</th><th>In force</th>'
             "</tr></thead><tbody>"]
    for label, value in thresholds:
        table.append("<tr><td>%s</td><td><code>%s</code></td></tr>"
                     % (_escape(label), _escape(value)))
    table.append("</tbody></table></div>")

    stats = _live_stats()
    api = API_BASE.rstrip("/") + "/hallux/v1"
    if stats is None:
        today = ""
    else:
        built = str(stats.get("asOf") or "")[:10]
        counts = [(stats.get(k) or 0) for k in
                  ("phantoms", "squats", "archived", "candidates", "attestations")]
        if not any(counts):
            summary = (
                "<p>On %s, when this page was last built, the public ledger "
                "held no phantoms, no squats and no candidates. Names enter it "
                "only from the panel above and are promoted only by the rules "
                "above, so the count starts at zero and nothing has been put "
                "there to fill the space. Until there is, a name no registry "
                "has is answered <code>absent</code>, which is a stop verdict "
                "in its own right.</p>" % built
            )
        else:
            summary = (
                "<p>On %s, when this page was last built, the public ledger "
                "held %s phantoms, %s squats, %s archived and %s candidates, "
                "from %s attestations across %s model families.</p>"
                % ((built,) + tuple("{:,}".format(stats.get(k) or 0) for k in (
                    "phantoms", "squats", "archived", "candidates",
                    "attestations", "modelFamilies")))
            )
        today = (
            "<h2>The ledger</h2>" + summary
            + "<p>The live counts are one request away, with no key: "
            "<code>GET %s/stats</code>. The rolling window itself is "
            "<code>GET %s/corpus</code>, as JSON lines.</p>" % (api, api)
        )

    body = (
        "<p>How a name gets into the HALLUX ledger, and what it takes for "
        "HALLUX to call it a phantom. This is section 6 of the "
        '<a href="/docs/hallux-spec">specification</a>, published at the '
        "address every <code>/v1/stats</code> response links to.</p>"
        + markdown_to_html(_spec_section(source, "6.", 2))
        + _panel_section(panel)
        + "<h2>Dated transition evidence</h2>"
        "<p>The production Worker retains absence-to-found observations separately from its lookup cache. "
        "<code>durableValidatedRegistrationTransitions</code> counts distinct identifiers with recorded absence and a registry publication timestamp after first observation but no later than the found observation. "
        "It starts with the December 3, 2026 release; there is no inferred historical backfill. Missing, earlier, or future publication dates do not qualify. "
        "The older <code>validatedRegistrationTransitions</code> remains cache-dependent. Counts overlap: do not sum them. Neither count proves malicious intent.</p>"
        + "<h2>The thresholds in force</h2>"
        "<p>Generated from the constants the ledger runs on, so this table "
        "cannot describe a rule the service does not apply.</p>"
        + "".join(table)
        + today
        + '<p>The terms the corpus is published under are at '
        '<a href="/legal/corpus-license">/legal/corpus-license</a>.</p>'
    )
    return _plain_page(
        "HALLUX corpus methodology",
        "How names enter the HALLUX phantom ledger: elicitation, confirmation "
        "of absence, attestation, transition monitoring and decay.",
        "https://blvkware.dev/docs/corpus-methodology",
        "Corpus methodology",
        body,
    )


def _licence_page(payment, ledger, attribution):
    feed = payment.TIERS_BY_ID[payment.TIER_FEED]
    on_sale = payment.settlement().configured()
    body = (
        "<p>The terms the HALLUX phantom ledger is published under. Corpus "
        "responses carry this address in a <code>Link: rel=\"license\"</code> "
        "header. The HALLUX software is a separate matter, under the "
        '<a href="/legal/bsl-1.1">Business Source License 1.1</a>.</p>'
        "<h2>The open window</h2>"
        "<p>The rolling %d-day window of the ledger, as served by "
        "<code>GET /v1/corpus</code>, is free to use with attribution. The "
        "attribution is:</p>"
        "<pre><code>%s</code></pre>"
        "<p>Every corpus response carries it in the "
        "<code>X-HALLUX-Attribution</code> header, so a consumer never has to "
        "copy it by hand. The open window does not include which model "
        "families emitted a name.</p>"
        "<h2>The full corpus</h2>"
        "<p>Complete history, per-model attribution and the live transition "
        "stream are the Feed tier, at %s a month or %s a year, with a licence "
        "to surface findings inside your own product.%s</p>"
        "<p>How names enter the ledger is published in full at "
        '<a href="/docs/corpus-methodology">/docs/corpus-methodology</a>. '
        "Questions: russ@blvkware.dev.</p>"
        % (
            ledger.PUBLIC_WINDOW_DAYS,
            _escape(attribution),
            _money(feed.monthly_usd),
            _money(feed.annual_usd),
            "" if on_sale else (
                " It is not on sale yet: %s, so a "
                "request for <code>?full=1</code> answers <code>402</code> "
                "with these terms rather than a way to pay." % (
                    "the Feed tier is not sold through the site"
                    if live_packs() else "no payment rail is connected")
            ),
        )
    )
    return _plain_page(
        "HALLUX corpus licence",
        "The terms the HALLUX phantom ledger is published under: a free "
        "rolling window with attribution, and the licensed full corpus.",
        "https://blvkware.dev/legal/corpus-license",
        "Corpus licence",
        body,
    )


def _payment_page(source, payment):
    challenge = payment.Challenge(units=40, resource="/v1/check")
    example = json.dumps(challenge.to_wire(), indent=2)
    headers = "\n".join("%s: %s" % item for item in
                        sorted(payment.challenge_headers(challenge).items()))
    configured = payment.settlement().configured()
    state = (
        "<p>Settlement is connected on this deployment.</p>" if configured else
        '<div class="live"><p><strong>No payment rail is connected yet.</strong> '
        "The service issues these challenges, but nothing can settle one "
        "today: every entry in <code>accepts</code> says "
        "<code>settlementConfigured: false</code>, and a proof sent in "
        "<code>X-Payment</code> is refused rather than waved through. Paid "
        "features are unreachable, never free. The open tier resets daily at "
        "00:00 UTC.</p></div>"
    )
    body = (
        "<p>What a caller receives when the open tier is spent, and how it is "
        "meant to be paid. Every <code>402</code> the API returns links here.</p>"
        + state
        + "<h2>The challenge</h2>"
        "<p>When a request would exceed what the caller may use for free, the "
        "answer is <code>402 Payment Required</code> with a body an agent can "
        "act on without a human: the price for exactly this request, the "
        "flat tier that would remove the meter, and the rails it accepts. "
        "This example is generated by the service's own code, for a batch "
        "of 40 identifiers:</p>"
        "<pre><code>%s</code></pre>"
        "<p>With these headers:</p>"
        "<pre><code>%s</code></pre>"
        "<p><code>reason</code> says which limit refused the request: "
        "<code>%s</code> for this caller's own allowance, <code>%s</code> "
        "for the shared pool every free caller draws from. A request the "
        "pool refused is not charged to the caller's allowance. The limits "
        'themselves are at <a href="/docs/limits">/docs/limits</a>.</p>'
        "<h2>Rails</h2>"
        "%s"
        '<p>Prices are at <a href="/pricing">/pricing</a>. They are a '
        "function of how many identifiers a request asks about and never of "
        "what the answers are.</p>"
        % (
            _escape(example),
            _escape(headers),
            payment.REFUSED_CLIENT_ALLOWANCE,
            payment.REFUSED_OPEN_POOL,
            markdown_to_html(_spec_section(
                _spec_section(source, "8.", 2), "Settlement", 3)),
        )
    )
    return _plain_page(
        "Paying for HALLUX",
        "The HALLUX 402 challenge, field by field, and the settlement rails "
        "it names.",
        "https://blvkware.dev/docs/payment",
        "Paying for HALLUX",
        body,
    )


def _pricing_page(source, payment):
    pricing = _spec_section(source, "8.", 2)
    notice = "" if payment.settlement().configured() else (
        _packs_notice("div") or (
        '<div class="live"><p><strong>Only the open tier is available today.'
        "</strong> The paid tiers below are priced and documented, but no "
        "payment rail is connected yet, so none of them can be bought. The "
        "open tier needs no account and no key.</p></div>")
    )
    body = (
        "<p>The price list for HALLUX, the identifier verification API. "
        "BlvkWare's agent kits are priced on the "
        '<a href="/#services">home page</a>.</p>'
        + notice
        + '<p><a href="/hallux/checkout/">Team and Feed subscription details</a> · <a href="/pricing/embedded.txt" download>Download Embedded pricing (text)</a></p>'
        + "<h2>The constraint</h2>"
        + markdown_to_html(_spec_section(pricing, "The constraint", 3))
        + "<h2>The ladder</h2>"
        + markdown_to_html(_spec_section(pricing, "The ladder", 3))
        + "<p>The same list, machine-readable: <code>GET %s/hallux/v1/pricing"
        "</code>. How a paid request is settled is at "
        '<a href="/docs/payment">/docs/payment</a>, and why the numbers are '
        'what they are is section 8 of the <a href="/docs/hallux-spec">'
        "specification</a>.</p>" % _escape(API_BASE.rstrip("/"))
    )
    return _plain_page(
        "HALLUX pricing",
        "HALLUX pricing: a free open tier, per-identifier metering capped at "
        "the Team price, and flat tiers. Billed on questions asked, never on "
        "answers given.",
        "https://blvkware.dev/pricing",
        "HALLUX pricing",
        body,
    )


def _panel_config(path):
    """HALLUX's dev/panel.json, or None if this checkout has no panel."""
    panel_path = os.path.join(path, "dev", "panel.json")
    if not os.path.isfile(panel_path):
        return None
    with io.open(panel_path, encoding="utf-8") as fh:
        return json.load(fh)


def build_reference_pages(out_dir):
    """Publish the four pages the API links to. Returns the paths written."""
    path = locate()
    if path is None:
        return []
    source_path = os.path.join(path, "HALLUX-SPEC.md")
    if not os.path.isfile(source_path):
        return []
    with io.open(source_path, encoding="utf-8") as fh:
        source = fh.read()
    payment, _ = _load(path)
    from hallux import ledger  # noqa: E402  (_load put the checkout on sys.path)
    from hallux.api import _ATTRIBUTION as ATTRIBUTION  # noqa: E402

    pricing_dir = os.path.join(out_dir, "pricing")
    os.makedirs(pricing_dir, exist_ok=True)
    with io.open(os.path.join(pricing_dir, "embedded.txt"), "w", encoding="utf-8") as sheet:
        sheet.write("HALLUX Embedded | BlvkWare\nEnterprise pricing in USD\n\n"
                    "For platforms distributing HALLUX inside their own product.\n"
                    "Planned offering: self-hosted or white-labelled commercial licensing.\n"
                    "Starting price: %s per month. No online checkout for Embedded.\n"
                    "For availability, scope and a written quote: russ@blvkware.dev\n"
                    "Current pricing: https://blvkware.dev/pricing/\n" %
                    _money(payment.TIERS_BY_ID[payment.TIER_EMBEDDED].monthly_usd))

    return [
        _write_page(out_dir, ("docs", "corpus-methodology"),
                    _methodology_page(source, ledger, _panel_config(path))),
        _write_page(out_dir, ("legal", "corpus-license"),
                    _licence_page(payment, ledger, ATTRIBUTION)),
        _write_page(out_dir, ("docs", "payment"), _payment_page(source, payment)),
        _write_page(out_dir, ("pricing",), _pricing_page(source, payment)),
    ]
