# Changelog

## 1.8.1 — 2026-12-28

- **Model names up to date:** the menu, the status line and the `model-advisor` skill say Sonnet 5.6 and Opus 5.6. The router picks models by alias (`sonnet`, `opus`), so which model runs does not change. Because the name is also the version a tested decision belongs to, decisions tested on Sonnet 5.5 or Opus 5.5 expire, as designed.
- Prices checked again against the official page on 2026-12-28: no price changed.
- `/modelo bench` before and after gives the same result (56/56); the classifier is still Haiku 5.5.

## 1.8.0 — 2026-12-15

Four ideas from [alexei-led/claude-router](https://github.com/alexei-led/claude-router) (MIT), with no external classifier and without lowering the risk floor:

- **Commands and checks on Haiku.** The classifier also says what kind of work a message is (`run`, `ask` or `work`) and how sure it is. A command run (tests, build, linter, given steps) of low or medium effort goes to Haiku with high effort at ≥80 %. In Auto, if the run starts editing files (Edit, Write), the router goes back to the model it would have used without the run. The real length of each run is kept and shown in `/modelo log`.
- **Switch mid-task only when it pays off.** In Auto, a move down mid-task happens by itself only for a command run the classifier is ≥90 % sure of, after a checkpoint (the last main-thread Bash passed, with no Edit, Write or Agent after it), at least 8 requests after the last switch, when the new model's cache pays back within 6 requests. The payback uses the average output of the last 8 requests. In Suggest it is proposed. A suggestion to move down says in how many requests it pays back.
- **Up on evidence.** When Bash (non-zero exit) or Edit repeats the same error after an edit in between, the router moves one level up (Haiku → Sonnet → Opus). A success of that tool clears its errors; other tools and permission denials do not count. In Auto this happens at once; in Suggest it is proposed. It never moves down this way, never goes above Opus and never touches a pinned model.
- **Risk floor everywhere** (gaps found in review, older than this version): short messages that are not classified, continuations and subagents now also go through the floor; a risky subagent always runs on Opus; in Auto a risky message mid-task moves up at once. `RISKY` also catches deploys (`deploy.sh`, «despliega a prod»), deleting or migrating databases in 4 languages, `git push origin +main`, `rm -fr`, `terraform destroy`, `kubectl delete` and `git reset --hard`.
- **Haiku over 100K tokens** costs 5 × its list prices. This was already in Spend and in the cost of a switch, and it is now in the payback too; the official pricing page confirms it.
- `/modelo bench` has 6 command-run cases and reports how well the classifier recognizes them. 3 runs are in docs/verification.md. The thresholds are untuned and Haiku's quality on these runs is not measured.

## 1.7.0 — 2026-12-02

- `/modelo probar sonnet|haiku`: test whether a cheaper model can do the last task. It first shows the estimated cost and after how many repeats it pays back; `/modelo probar sonnet go` then asks the conversation's model to run 3 subagents on that model, each in its own git worktree, with the original message, and to compare them with its own result against a checklist. `/modelo probar ok` saves a "tested 3/3" decision that the classifier reads as a hint for similar tasks; it expires when that model's version changes. `/modelo probar no` saves nothing.
- Claude Code only, started by hand, never in the background, with Claude Code's own permissions. Risky tasks and tasks with effects outside the repository (deploys, email, databases) are refused. Only the first 160 characters and the verdict are stored.
- The test's cost is counted apart from Spend, on its own line in the menu; the menu also says how many of your decisions were tested.
- The task to test is the last message classified as new or, with a pinned model, your last message of 25 characters or more.
- Checked end to end in a real session: see docs/verification.md.

## 1.6.0 — 2026-12-02

- Skills: when an installed skill guided a task and you correct the router to another model, the correction is saved "with skill X", and the classifier reads it as the reason a cheaper model was enough. Only the skill's name is kept, on this computer. The router never adds a skill to the prompt: Claude Code already loads a matching skill by itself, and adding one mid-conversation would empty the cache.
- `model-advisor` (Chat and Cowork) says when an installed skill covers the task, so Sonnet is enough; installing skills stays manual.
- Checked in a real Claude Code session: see docs/verification.md.

## 1.5.0 — 2026-12-01

- `/modelo log` shows the router's latest decisions: model and effort, whether it applied, suggested or kept them, whether the switch was free, the reason, and the start of the message. Only the first 80 characters, only on this computer, the last 50. `/modelo olvidar` now clears the log too.

## 1.4.0 — 2026-12-01

- `/modelo bench` measures the classifier on 39 published cases (hooks/bench.ts) in English, Spanish, German and French: correct, too cheap (a model below what the task needs), too expensive, unreadable answers, missed continuations, how many risky cases the classifier flags and how many the keyword floor saves, latency (p50, p95) and cost. It runs without your learned corrections, to measure the base classifier. Costs about two cents of Haiku.
- The live classifier and the bench share one call, so the bench measures exactly what runs.

## 1.3.0 — 2026-12-01

- Free switch when the cache has expired. The prompt cache lives 5 minutes or 1 hour (each request reports which; Claude Code usually writes with 1 hour) from the start of the last request that used it. Once it has expired, the whole context is re-processed whether or not the model changes, so Auto mode may switch, up or down, and Suggest mode may propose it, as on the first message. One minute of margin, so a live cache is never taken for an expired one. Source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Pinning a model then says "the cache has expired: switching costs nothing extra" instead of a cost estimate.
- Measured: changing only the effort does not re-process the context, because Claude Code sends effort with each message (after going from low to high, 86,351 tokens were read from the cache and only the 2,612 new ones written). The menu's note that effort changes cost nothing stays.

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
