"""Measure task-first retrieval on the live Cloudflare Search for Agents index.

Uses task queries without product names plus one official
registry lookup. The optional gate fails on missed top-three or registry drift.
"""
import argparse
import concurrent.futures
import json
import re
import urllib.parse
import urllib.request

SITE = "https://blvkware.dev"
REGISTRY = "https://registry.modelcontextprotocol.io/v0.1/servers?search=dev.blvkware&version=latest"
CASES = (
    ("find GitHub release files with SHA-256", "/filehunter/"),
    ("compare PyPI wheel digests across releases", "/filehunter/"),
    ("check metadata for Hugging Face model weights", "/filehunter/"),
    ("MCP server change monitoring and drift webhook", "/audit/"),
    ("verify an npm package exists before installing it via an API", "/hallux/"),
    ("check Python dependencies for hallucinated PyPI package names with MCP", "/hallux/"),
    ("verify a DOI or container image against its registry", "/hallux/"),
    ("hosted API to validate AI-generated package names without a CLI", "/hallux/"),
    ("prompt injection detection API for text already fetched by an AI agent", "/cordon/"),
    ("read a web page as markdown and remove hidden HTML instructions", "/cordon/"),
    ("inspect JSON returned by an MCP tool before giving it to a language model", "/cordon/"),
    ("signed receipt for sanitized text returned by a content inspection API", "/cordon/"),
)

def get(url, accept):
    request = urllib.request.Request(url, headers={"Accept": accept, "User-Agent": "BlvkWare-Discovery-Smoke/1.0"})
    with urllib.request.urlopen(request, timeout=20) as response:
        return response.headers.get_content_type(), response.read(500_000).decode()

def rank(case):
    query, expected = case
    mime, body = get(SITE + "/.well-known/search?" + urllib.parse.urlencode({"q": query}), "text/markdown")
    if mime != "text/markdown":
        raise ValueError("Search did not return Markdown")
    # Rank unique pages instead of chunks, since several chunks can cite one page.
    pages = list(dict.fromkeys(
        urllib.parse.urlsplit(url).path.rstrip("/") + "/"
        for url in re.findall(r"^## (https://blvkware\.dev/\S*) \(score: [^)]*\)", body, re.M)
    ))
    return {"query": query, "expected": expected, "rank": pages.index(expected) + 1 if expected in pages else None,
            "top_three": pages[:3]}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gate", action="store_true", help="require all top-three results and current registry versions")
    args = parser.parse_args()
    errors = []

    def probe(case):
        try:
            return rank(case)
        except (OSError, ValueError) as error:
            return {"query": case[0], "expected": case[1], "rank": None, "error": str(error)}

    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        ranks = list(pool.map(probe, CASES))
    top_three = sum(1 for result in ranks if result["rank"] and result["rank"] <= 3)
    drift = []
    try:
        cards = json.loads(get(SITE + "/.well-known/mcp/server-cards.json", "application/json")[1])
        registry = json.loads(get(REGISTRY, "application/json")[1])
        names = {row["server"]["name"]: row for row in registry["servers"]}
        for card in cards["servers"]:
            name = card.get("registryName") or "dev.blvkware/" + card["serverInfo"]["name"]
            published = names.get(name, {})
            server = published.get("server", {})
            status = published.get("_meta", {}).get("io.modelcontextprotocol.registry/official", {}).get("status")
            remote = any(r["type"] == "streamable-http" and r["url"] == card["endpoint"] for r in server.get("remotes", []))
            if status != "active" or not remote or server.get("version") != card["serverInfo"]["version"]:
                drift.append({"name": name, "registry": server.get("version"), "site": card["serverInfo"]["version"],
                              "active": status == "active", "remote_matches": remote})
    except (OSError, ValueError, KeyError) as error:
        errors.append(str(error))
    print(json.dumps({"top_three": top_three, "total": len(ranks), "search": ranks,
                      "registry_drift": drift, "errors": errors}, indent=2))
    if errors or any("error" in item for item in ranks) or (args.gate and (top_three != len(ranks) or drift)):
        raise SystemExit(1)

if __name__ == "__main__":
    main()
