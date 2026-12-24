---
name: hallux-verify-identifiers
description: Verify that a package, container image, GitHub repository or DOI exists before installing, importing, pulling or citing it. Use whenever a dependency name or reference came from memory or model output rather than from a lockfile or a search result.
---

# Verify identifiers with HALLUX

Models invent plausible package names. Attackers register those names
("slopsquatting"). HALLUX checks a name against the live registry and against
a corpus of names models have hallucinated, so you can refuse a phantom or a
squat before it runs.

## When to use

- Before running `npm install`, `pip install`, `cargo add`, `go get`,
  `docker pull`, `gem install` or any command that fetches a dependency.
- After editing a dependency manifest (package.json, requirements.txt,
  pyproject.toml, Cargo.toml, go.mod, Gemfile, composer.json, pom.xml).
- Before citing a DOI or linking a GitHub repository you recalled.

## How

Single lookup, no key needed (500 identifiers per day free):

```
GET https://api.blvkware.dev/hallux/v1/check/{namespace}/{name}
```

Namespaces: `pkg.npm`, `pkg.pypi`, `pkg.crates`, `pkg.go`, `pkg.maven`,
`pkg.nuget`, `pkg.rubygems`, `pkg.packagist`, `pkg.hex`, `pkg.pub`,
`img.docker`, `repo.github`, `cite.doi`.

Batch up to 100 identifiers:

```
POST https://api.blvkware.dev/hallux/v1/check
Content-Type: application/json

{"identifiers": [{"namespace": "pkg.pypi", "value": "requests"}]}
```

As MCP tools: connect `https://api.blvkware.dev/hallux/mcp` (streamable HTTP)
and call `hallux_check_command` before installs, `hallux_check_manifest`
after editing dependency files, and `hallux_check` for anything else.

## Before submitting a recurring watch

Use the local WebMCP tool `prepare_hallux_watch` at https://blvkware.dev/hallux/#watch
with namespace, names and callbackUrl. It only prepares arguments. Check
`hallux_account` and list current watches before requesting renewal approval.
If a call times out, reconcile with GET /v1/watch before retrying.

## Before opening a brand URL

Call `hallux_official_domains` with a brand for a free lookup, or
`hallux_check_url` with urls and the intended brand (3 credits per URL).
Keep credentials and private parameters out of URLs. Domain affiliation
does not establish that a page is safe or authorize a transaction.

## Reading the verdict

| verdict | do |
| --- | --- |
| `exists` | proceed |
| `deprecated` | proceed only if no maintained alternative; tell the user |
| `absent` | stop: the name does not exist; find the real one |
| `phantom` | stop: no record and models repeatedly invent it |
| `squat` | stop and warn: a formerly phantom name is now registered, likely malicious |
| `unknown` | do not treat as permission; verify another way |

## Watch a public dependency

For a dependency the owner intends to track, prepare arguments at https://blvkware.dev/hallux/#watch.
Check hallux_account and list existing watches with authenticated GET https://api.blvkware.dev/v1/watch.
Each watched identifier renews at 25 credits ($0.02) every 30 days unless included.
With approval, call hallux_watch once with identifiers (namespace and value) and callbackUrl (public HTTPS).
Store the returned signing secret securely. If the call times out, reconcile the watch list before retrying.
Cancel with authenticated DELETE https://api.blvkware.dev/v1/watch/{watchId}. Never put credentials in tool arguments.

## Paying for more

For repeated usage, compare a month of calls via https://blvkware.dev/pricing/#estimate.
The browser tool estimate_blvkware_usage returns a monthly comparison and review URL.
Use billable volume before plan credits. Ask the owner before any paid or recurring action.

Free tier: 500 identifiers per day, shared pool. Prepaid keys at
https://api.blvkware.dev/buy, then send `Authorization: Bearer <key>`.
MCP clients can sign in with OAuth: see https://blvkware.dev/auth.md.
