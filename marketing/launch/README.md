# Launch pack

Ready-to-paste copy and the images that go with it. Posting needs your own accounts,
so nothing here posts itself.

| File | For | Audience |
|---|---|---|
| `kits.md` | Product Hunt, LinkedIn, X, Reddit, Indie Hackers, Google Ads, Meta ads | Business owners |
| `hallux.md` | Show HN, developer subreddits, X, MCP directories | Developers, agent builders |
| `watchpin.md` | Watchpin Show HN and Reddit (December 2026, built around the published MCP registry crawl) | Developers, registry and gateway teams |
| `cordon.md` | CORDON Show HN, Reddit, Smithery and mcp.so listing text (December 2026, built around the published evaluation) | Developers, agent builders |
| `check.py` | Holds every block to its platform limit, the site's prices and the copy rules | You, before pasting |
| `LAUNCH-DAY.md` | The Product Hunt day, hour by hour (Central time), PH rules, what to check if something breaks | You, on 29 September |

Run `python marketing/launch/check.py` after editing any copy. It fails on a block over
its limit, an em or en dash, a price the site does not charge, or a count (jobs, free
checks a day) that no longer matches the catalog or HALLUX.

## Status

| Channel | Status | Needs |
|---|---|---|
| Official MCP Registry | **Listed 2026-09-22** as `dev.blvkware/hallux` (active) | Nothing. Updates: bump `version` in hallux `deploy/mcp-registry/server.json`, run `python dev/publish-registry.py publish` |
| mcp.so | **Submitted 2026-09-22**, [chatmcp/mcpso#4310](https://github.com/chatmcp/mcpso/issues/4310) | Nothing; watch the issue |
| mcpservers.org | **Submitted 2026-09-22**, free tier, review within 2 weeks | Nothing; approval email goes to russ@blvkware.dev |
| PulseMCP | Submissions paused on their side; they help run the official registry | Re-check later |
| Glama (HALLUX) | **Claimed 2026-09-23**, ownership verified (HTTP challenge served by the API at `/.well-known/glama.json`), thumbnail set; Healthy, TDQS A 4.3 | By hand: 3 categories (Developer Tools, Security, Coding Agents) and the Publisher profile; the form's pickers resist automation |
| Glama (pkgguard) | **Submitted for review 2026-09-23** (`rxslice/pkgguard-API`) | Wait for its page at glama.ai/mcp/servers/rxslice/pkgguard-API |
| awesome-remote-mcp-servers | **PR opened**, [punkpeye/awesome-remote-mcp-servers#553](https://github.com/punkpeye/awesome-remote-mcp-servers/pull/553); submission check passed | Maintainer merge |
| awesome-mcp-servers (pkgguard) | Ready, Security section | pkgguard's Glama page first, same reason |
| Smithery | **Listed 2026-09-23** as [`blvkware/hallux`](https://smithery.ai/servers/blvkware/hallux) (namespace `blvkware` created in the account), release SUCCESS, **quality 100/100** with the Typed Output badge (output schemas, full parameter descriptions, uploaded icon) | Optional: Smithery's verified badge needs a paid developer plan plus a DNS TXT record, so it is left alone |
| Show HN | **Refused 2026-09-23**: HN said it is not accepting posts right now "because of the recent surge in volume". The account `blvkware` was created that morning (karma 1), and new accounts are the likely target | Retry on a weekday morning ET; meanwhile a few genuine comments from the account; or ask hn@ycombinator.com (draft in the chat, 2026-09-23) |
| X | **Posted 2026-09-23** by @BlvkWare: full HALLUX thread (3 posts, `og/hallux.png` on the first), [status 2102654767977640348](https://x.com/BlvkWare/status/2102654767977640348) | Kits thread later (`kits.md` X 1-4) |
| Indie Hackers | **Product page live 2026-09-23**: [BlvkWare Agent Kits](https://www.indiehackers.com/product/blvkware-agent-kits) (motivation max 220 chars; tags AI, B2B, Bots, Productivity; solo, bootstrapped, Sales & Transactions). Account `AIWinLab` still cannot publish (re-checked 2026-09-27: "Publishing is open to established members. Leave a couple of comments") | You: leave 2 or 3 genuine comments on IH posts to unlock; then post `IH title`/`IH body` on launch day. Revenue data is optional |
| Product Hunt | **Scheduled for 2026-09-29 12:01am PDT**: [BlvkWare Agent Kits](https://www.producthunt.com/products/blvkware-agent-kits) with `PH *` copy, thumbnail, 5 gallery images, tags AI / Productivity / No-Code, first comment | Done 2026-09-25: demo on YouTube (https://youtu.be/zI-yY7rHAv0, channel @blvkware), 3rd in the PH gallery; animated `ph-thumbnail.gif` as the launch thumbnail; shoutouts Claude Code, Product Hunt, GitHub (the user's words) plus Gumroad and Netlify. Be around on the 29th to answer comments; share the link on X/LinkedIn that morning. **Audited 2026-09-27**: all fields, gallery, video, GIF thumbnail, 5 shoutouts, pricing (paid) present; pinned first comment and description updated to describe the runtime (they said "not running software"). PH pre-launch dashboard: every item ticked. 12 reply drafts, `X launch day` and a LinkedIn comment added to `kits.md`. No PH promo code set (optional, your pricing call) |
| Reddit, LinkedIn | Copy in `kits.md`, `hallux.md` and `cordon.md` | Your accounts |
| CORDON listings (checked 2026-12-14) | Official MCP Registry `dev.blvkware/cordon` 1.1.0 active; Glama lists HALLUX and CORDON. **Not on Smithery** (only `blvkware/hallux`), **not on mcp.so** (HALLUX issue #4310 still unanswered) | You: Smithery "Add server" and an mcp.so issue, text in `cordon.md` |
| Gumroad listings | **Done 2026-09-23**, refreshed 2026-09-27 (runtime bullets, new covers; "What it is not" now says not hosted software), verified on the public pages | Nothing |

## Update (checked 2026-12-26)

| Channel | State |
|---|---|
| Smithery | **Gone.** Smithery shut down its accounts, CLI and proxy on 2026-10-31 and is now a curated Arcade directory; `blvkware/hallux` returns 404 and there is no submit path |
| Glama | HALLUX, CORDON and FileHunter are all listed (search for "blvkware", checked 2026-12-26). Watchpin is not an MCP server, so it has no listing |
| mcp.so | Not listed (search finds nothing). Submissions now cost $69 (standard) or $99 (featured); the old free GitHub issue route was never answered |
| Official MCP Registry | `dev.blvkware/hallux` 1.3.3, `dev.blvkware/cordon` 1.3.0, `dev.blvkware.filehunter/filehunter` 1.1.0, all active |
| Show HN / Reddit | Copy for Watchpin in `watchpin.md`; the `blvkware` HN account is still karma 1 |

## Results (checked 2026-10-02)

| Channel | Result |
|---|---|
| Product Hunt (29 Sep) | 1 upvote, 0 comments, 2 followers. Not among the day's featured launches |
| Gumroad, all products, 30 days | 26 product views (all "direct", many of them our own checks), 0 sales |
| YouTube demo | 0 views |
| X @BlvkWare | 3 followers; HALLUX thread 30 views; kits post (24 Sep) 2 views. No launch-day post found |
| Indie Hackers | Product page only, 0 posts |
| awesome-remote-mcp-servers | PR merged 2026-09-23 |
| mcp.so | Issue still open, no response |
| Glama pkgguard | Page now exists, so the awesome-mcp-servers PR is unblocked |

Read: the product works end to end, but the launch reached almost nobody. Every account is
new, with no audience, and nothing was posted around the PH day. The next lever is reaching
buyers directly, not more polish.

## Images

- Social cards, one per page: `docs/assets/og/<page>.png` (1200x630). Shared links pick
  them up automatically; attach them by hand where a post takes an image.
- Kit ads: `marketing/kits/out/` (square 1080, story 1080x1920, landscape 1200x628,
  Gumroad covers and thumbnails).

## Suggested order

1. **Developers first, because it costs nothing and is testable.** Show HN for HALLUX on a
   weekday morning, US Eastern; the same day, the MCP directory listings (official MCP
   Registry, Smithery, Glama, mcp.so, PulseMCP) and r/mcp.
2. **Kits the following week.** Product Hunt (launch at 12:01am Pacific), then LinkedIn,
   X and r/SideProject the same day, linking the sample kit.
3. **Paid, once organic has shown which message lands.** Google search ads to
   `/sample-kit/` on the keywords in `kits.md`; Meta with the square and story creative.
   Start small and compare against organic before scaling.

## Before posting

- The live site, `https://blvkware.dev/`, shows the Developers menu, the sample kit
  and the per-page social cards.
- Gumroad: both kit products are published. The listings would convert better with a
  link to `https://blvkware.dev/sample-kit/` in their descriptions (a listing edit, so yours).
- Nothing in the copy claims customers, testimonials or results that do not exist. Keep it
  that way: the sample kit is the proof.
