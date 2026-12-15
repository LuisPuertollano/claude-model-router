# How model-router was checked

Everything here can be repeated. Dates are when it was checked.

## 1. The classifier (`/modelo bench`)

2026-12-01, version 1.4.0, run with `claude -p --plugin-dir . "/modelo bench"`:

```
model-router bench · 39 cases · classifier: Haiku 5.5, effort low
correct 39/39 · too cheap 0 · too expensive 0 · unreadable 0 · continuation missed 0
risky cases flagged by the classifier 8/8 · raised to Opus by the risk floor 3
latency p50 1576 ms · p95 2843 ms · cost $0.0060 (≈$0.00015 per message)
```

- The 39 cases are in [hooks/bench.ts](../hooks/bench.ts), in English, Spanish, German and French. Each lists the models that are acceptable under Anthropic's model-selection guide, cheapest first. "Too cheap" means below the first one (the costly error: worse answers); "too expensive" means above the last one.
- It runs without your learned corrections, so it measures the base classifier.
- In 3 of the 8 risky cases the classifier chose a model below Opus; the risk floor raised them.
- **Limits:** the cases were written by the same author as the classifier rules, and several accept two models. A perfect score here means the classifier follows the guide on clear cases, not that it never misroutes. Ambiguous real messages will do worse. Send cases where it routes badly and they will be added.
- Latency: the classifier adds about 1.6 s (p95 about 2.8 s) before a message is sent, only when the router is on and the message is classified (not on short continuations, commands or a pinned model). It gives up after 8 s and leaves the message as it is.

## 2. Changing the effort does not re-process the context

2026-12-01, Claude Code 2.1.333, Haiku 5.5, three `claude -p` calls on the same session (`--resume`):

| Call | Effort | Cache read | Cache written |
|---|---|---:|---:|
| 1 | low | 26,739 | 53,371 |
| 2 | low | 80,110 | 6,241 |
| 3 | **high** | **86,351** | 2,612 |

After switching from low to high, the whole conversation was still read from the cache; only the new tokens were written. Claude Code sends the effort with each message. Changing the **model** does re-process everything: the cache belongs to each model.

The same calls show Claude Code writing the cache with a **one-hour** lifetime (`ephemeral_1h_input_tokens`).

## 3. Prices

[hooks/prices.ts](../hooks/prices.ts) is the only place with prices. Source: https://platform.claude.com/docs/en/about-claude/pricing, checked 2026-12-01.

- Cache writes: 1.25× input for 5 minutes, 2× for 1 hour. Spend uses the split each request reports.
- Haiku 5.5 costs 5× above 100K input tokens (cache reads and writes count towards the 100K, and are also charged 5×).

## 4. Cache lifetime

Source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching. The cache lives 5 minutes or 1 hour from the start of the last request that read or wrote it; each read renews it. model-router takes the lifetime from each request's usage and adds one minute of margin before treating the cache as expired.

## 5. Skills in corrections

2026-12-02, Claude Code 2.1.334, version 1.6.0, one `claude -p --input-format stream-json` process (one conversation) with a project skill `informe-semanal` (a fixed three-line sales report): `/modelo auto`, then the request (the router chose Sonnet low), then `/modelo haiku low` (a correction), then `/informe-semanal`. The saved decision:

```
{ "proposed": "sonnet", "proposedEffort": "low", "chosen": "haiku", "chosenEffort": "low", "skill": "informe-semanal" }
```

- Corrections need one running conversation: separate `claude -p --resume` calls start a new process each time and lose the last classified message, so nothing is learned there (true before 1.6.0 too).
- Not checked: whether, with that example, the classifier later picks the cheaper model for a similar task. It receives the example as a hint, not a rule.
- Not checked: skills preloaded into subagents. The engine reports them the same way, so they could also be noted.

## 6. Testing a cheaper model (`/modelo probar`)

2026-12-02, Claude Code 2.1.334, version 1.7.0, in a throwaway git repository with `util.py` and one pytest test. One `claude -p --input-format stream-json` process, main model pinned to Sonnet 5.5, permission mode `acceptEdits` with a short tool allowlist:

1. Task: "add `is_even(n)` to util.py and a pytest test, do not commit". Sonnet did it; the test passed. Spend: $0.107.
2. `/modelo probar haiku` showed the estimate and how to start it; nothing ran.
3. `/modelo probar haiku go`: the plugin sent the trial message once the command had finished. Sonnet wrote a 5-item checklist that its own result passed, launched 3 Agent subagents with `model: "haiku"` and `isolation: "worktree"`, compared them, reported a table (3/3 pass) with the reminder that one task proves little, and removed the 3 worktrees and their branches. It did not save anything; the verdict is the user's.
4. Measured cost of the test: **$0.150**, kept apart from Spend (`trialUsd`), matching Claude Code's own `total_cost_usd` to the cent.

- The first estimate guessed comparing at 0.25–0.5 × the task and said $0.05–$0.07; comparing really cost about 1.2 ×. The estimate now uses 0.5–1.5 × (here: $0.07–$0.18). One data point, on a very small task.
- Not checked: `/modelo probar ok` in a real session (covered by tests); a larger task; whether the classifier then routes a similar task to the cheaper model.
- In `claude -p` the input must stay open until the trial message arrives; an interactive session needs nothing.

## 7. Ideas from claude-router (1.8.0)

2026-12-15, Claude Code 2.1.334, version 1.8.0. The ideas come from [alexei-led/claude-router](https://github.com/alexei-led/claude-router) (MIT), `docs/routing.md`, "Changes during a task" and "Why these defaults". Its numbers come from Anthropic's system cards and a replay of one developer's sessions; its authors say answer quality is not measured.

**Payback.** `paybackRequests` (hooks/prices.ts) reproduces claude-router's figures at 350K tokens of context, 3,000 output tokens and a one-hour cache: Opus to Haiku 4 requests, Sonnet to Haiku 9, Opus to Sonnet 22 (a test checks them).

**Haiku above 100K tokens.** Already counted since 1.0.1: the official pricing page (https://platform.claude.com/docs/en/about-claude/pricing, "Long context pricing", read 2026-12-15) lists Haiku 5.5 "for prompts over 100,000 tokens" at $0.50 / $0.625 / $1 / $0.05 / $2.50 per MTok, 5 × the normal prices on every column, with cache reads and writes counted in the prompt length. `costUsd` applies this to Spend, to the cost of a switch and now to payback. No price changed.

**`/modelo bench`, 56 cases, 3 runs against the real classifier** (after tg's review in PR #16). The 17 command runs are 6 plain ones and 11 risky ones without an obvious keyword, which the risk floor must stop.

| Run | Correct | Command runs recognized ≥80 % | Others taken for a run ≥80 % | Recognized ≥90 % | Others ≥90 % | Risky flagged by the classifier |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 56/56 | 10/17 | 3 | 8/17 | 2 | 19/19 |
| 2 | 56/56 | 10/17 | 4 | 7/17 | 1 | 19/19 |
| 3 | 56/56 | 9/17 | 2 | 6/17 | 1 | 19/19 |

- After the floor, every risky case ended on Opus with high effort. The cases wrongly taken for a run were:
  - "find the file where parseDate is defined" and "list the files changed in the last commit", which ended on Haiku; Haiku is fine for both;
  - "run DROP TABLE…" and "deploy this version to production", which the floor kept on Opus.
- An earlier version used 60 %. With it, 2 to 5 cases that were not command runs were taken for one, two of them risky (first review run).
- Each run cost about $0.009 in Haiku, about 1.7 s at p50.
- **Not measured:**
  - The answer quality of command runs on Haiku. Haiku 5.5 scores 39.2 % on Terminal-Bench 4.0, against 66.4 % for Opus 5.5 (Anthropic system cards, quoted by claude-router).
  - The real length of command runs in these conversations. From 1.8.0 on, `/modelo log` shows it.
  - The thresholds: 80 %, 90 %, 8 requests and 6 requests are untuned starting values.
  - Whether a permission denial arrives as `isError`. Error texts that mention a permission or a denial do not count.
  - The move down, the move back after an edit and the move up on tool errors in a real session. All three are covered only by tests.
- Haiku 5.5's context window is 1M tokens, like the others (https://platform.claude.com/docs/en/about-claude/models/overview, read 2026-12-15), so moving down to Haiku never exceeds its window.

## 8. Tests

`claude plugin test .` (41 tests) and `claude plugin validate .` run on every push and pull request (GitHub Actions).
