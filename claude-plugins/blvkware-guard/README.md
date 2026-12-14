# BlvkWare Guard for Claude Code

- **Install guard (hook).** Before Claude runs a Bash command that installs packages (npm, pip, uv, cargo, go, gem, composer, docker and more), every package name is checked with [HALLUX](https://api.blvkware.dev/llms.txt). Names that do not exist, or squats of names AI models invent, are denied with the reason shown to Claude; names needing review make Claude Code ask you. Other commands are untouched, and network errors never block.
- **MCP server vetting (tools + skill).** Adds the BlvkWare MCP server (`watchpin_inspect`, `watchpin_reputation`, `watchpin_monitor`, `hallux_check`, ...) and a skill that tells Claude to inspect a server for tool poisoning and rug pulls before trusting it.

## Install

```
claude plugin marketplace add rxslice/blvkware-claude-plugins
claude plugin install blvkware-guard@blvkware
```

## Cost

Free: 500 package names a day per address, no key. More: set `BLVKWARE_API_KEY` to a key from https://api.blvkware.dev/buy, or pay per call with x402. Set `BLVKWARE_ON_ERROR=ask` to be asked when a check cannot run.

License: Business Source License 1.1 with BlvkWare's Additional Use Grant (https://blvkware.dev/legal/bsl-1.1/).
