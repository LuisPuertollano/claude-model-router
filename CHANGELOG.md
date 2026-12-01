# Changelog

## 1.2.0 — 2026-12-01

- The Spend row now includes what subagents spend (against Opus, the model they would inherit if everything always ran on Opus). Before, only the main thread and the classifier counted, so a conversation that used subagents showed less than it really cost.

## 1.1.0 — 2026-12-01

- Risk floors: when a mistake would be hard to undo (production or deploys, deleting or migrating real data, security, credentials, money, contracts, taxes, legal or medical matters), the router never picks less than Opus with high effort. The classifier flags it (`"risk"`), and keywords in English, Spanish, German and French catch it even if the classifier does not. The reason starts with "risky: at least Opus".
- The same floor applies to subagents in Auto mode, and the Chat/Cowork skill recommends it.
- It only raises the choice: a model you pick by hand still wins.

## 1.0.1 — 2026-12-01

- Spend counts one-hour cache writes at 2× the input price (five-minute writes stay at 1.25×), using the split each request reports. Claude Code usually writes with one hour, so earlier versions under-counted those writes.
- The "switching re-processes ~N tokens (≈$X)" note uses the cache lifetime the conversation actually uses.
- Prices now cite their source and the date they were checked: https://platform.claude.com/docs/en/about-claude/pricing (2026-12-01). No price changed.

## 1.0.0 — 2026-11

- Learns from your corrections, shows spend against always using Opus, readable in the terminal.
