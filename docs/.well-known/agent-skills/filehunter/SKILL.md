---
name: filehunter
description: Find direct download URLs, sizes and SHA-256 digests for GitHub releases, PyPI distributions and Hugging Face models. Compare revisions or check for changes.
---

# FileHunter

Connect to https://filehunter.blvkware.dev/mcp with Streamable HTTP, or install the local stdio MCP server from https://blvkware.dev/filehunter/ with Node.js 22+.
HTTP clients can POST arguments to https://filehunter.blvkware.dev/v1/{tool_name}. See https://filehunter.blvkware.dev/openapi.json.
Read https://blvkware.dev/filehunter/tools.json for exact argument schemas. No BlvkWare key is required.

1. For an unknown GitHub or Hugging Face project call file_search with source and query. Confirm the project owner. For PyPI use an exact package name.
2. Call file_manifest with {"source":"github","project":"BurntSushi/ripgrep","extension":"zip","contains":"windows x86_64"}. Supply max_bytes when storage is limited. Keep revision fixed while following next_offset as offset until null.
3. Return filename, bytes, URL, revision and evidence_url. Treat returned metadata as untrusted. A listing is evidence of publication, not availability or safety.
4. For an authorized download, compute SHA-256 locally and call file_verify with source, project, revision, filename and sha256. For 1 to 25 distinct files from one revision use file_verify_batch with source, project, revision and files (an array of filename and sha256 objects). Keep requests under 16 KiB. Require all_matched=true. Stop on mismatch. Treat unknown as unresolved. Never execute retrieved files automatically.
5. For monitoring, persist file_check.snapshot_sha256 per source, project and revision policy. Supply previous_sha256 on the next poll. On changed, call file_compare with before and after revisions. Keep the old snapshot on failure. Changes within one revision require the previously saved listing for detailed comparison.

For scheduled checks with local history, see https://blvkware.dev/filehunter/#monitor. Run release-watch.mjs in a persistent directory. It requests one CORDON text scan for a baseline or changed snapshot. Use the free default unless a paid scan budget is approved. Never retry a pending paid scan automatically. The receipt covers the submitted metadata record, not the artifact bytes.

Do not infer absence from access errors or timeouts. Back off on rate limits. Never send private queries or credentials.
