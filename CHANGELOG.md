# Changelog

## 1.0.1 — 2026-12-01

- Spend counts one-hour cache writes at 2× the input price (five-minute writes stay at 1.25×), using the split each request reports. Claude Code usually writes with one hour, so earlier versions under-counted those writes.
- The "switching re-processes ~N tokens (≈$X)" note uses the cache lifetime the conversation actually uses.
- Prices now cite their source and the date they were checked: https://platform.claude.com/docs/en/about-claude/pricing (2026-12-01). No price changed.

## 1.0.0 — 2026-11

- Learns from your corrections, shows spend against always using Opus, readable in the terminal.
