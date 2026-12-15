# model-router

**English** · [Español](README.es.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Website](https://luispuertollano.github.io/claude-model-router/)

**The right Claude model and effort for each conversation, following Anthropic's guide, without re-processing your context behind your back.**

![The router's menu in Claude Code](docs/img/shots/menu-app.png)

<img src="docs/img/shots/menu-sage.png" alt="Sage green palette" width="49%"> <img src="docs/img/shots/menu-night.png" alt="Night blue palette" width="49%">

![Terminal, night blue](docs/img/shots/term-night.png)
![Terminal, dark cream](docs/img/shots/term-cream.png)

*Real screenshots (menu in Spanish). Desktop app: the app's colours, sage green and night blue. Terminal (Claude Code CLI): night blue and dark cream.*

Most people run everything on the same model and effort: they overpay on simple work and fall short on hard work. This plugin fixes that:

- **Claude Code — a `↯ Router ▾` button next to the model picker.** It opens a menu above the prompt: *Mode* (the app's model, *Suggest*, *Auto*), *Pin* Haiku, Sonnet, Opus or Fable, *Effort* (low → max) and *Language* (ES, EN, DE, FR). Each conversation remembers its own mode; new ones start off.
- **Haiku classifies your message** with the rules of Anthropic's [*Which Claude model should you build with?*](https://claude.dev/blog/which-claude-model-should-you-build-with/): Haiku for simple and repetitive work, Sonnet for scoped tasks, Opus by default, Fable only for ambitious open-ended work. Effort comes from four questions: back-and-forth? `low` · costly mistake? `high` · long critical job? `xhigh` · otherwise `medium`.
- **No hidden costs.** Switching model mid-conversation re-processes the whole context, because the cache belongs to each model. So the mod only switches by itself when that costs nothing extra: on the **first message**, or once the cache has expired (it lives 5 minutes or 1 hour, and each request says which). Otherwise it **suggests**, shows the tokens a switch would cost, and changes nothing until you press *Switch*. Two exceptions, both from [claude-router](https://github.com/alexei-led/claude-router): in *Auto* it moves down mid-task by itself when the new model's cache pays for itself before the run is likely to end (a run of commands and checks the classifier is 90 % sure of, a passed Bash check with no edit after it, at least 8 requests since the last switch, and paid back within 6 requests); and it moves **up** one level when Bash or Edit repeats the same error after an edit. A suggestion to move down also says in how many requests it pays back.
- **Commands and checks on Haiku.** A message that only runs commands or checks that are already specified (run the tests, the build, the linter, a given list of steps) goes to Haiku with high effort when the classifier is at least 80 % sure and the work is of low or medium effort. Such runs last many requests, so Haiku repays its cache write. If the run starts editing files, Auto goes back to the model it had before. The risk floor still wins, also for short messages, continuations and subagents.
- **Risk floor.** When a mistake would be hard to undo (production or deploys, deleting or migrating real data, security, credentials, money, contracts, taxes, legal or medical matters), it never picks less than **Opus with high effort**. The classifier flags it, and keywords in four languages catch it if the classifier does not. A model you pick by hand still wins.
- **Cheaper subagents.** In *Auto*, Explore runs on Haiku and other generic subagents are classified, never above the conversation's model. What they spend counts in *Spend*.
- **Learns your goals.** When you correct it (you pin another model, or pick *Keep* when it proposes a switch on the first message), it saves the start of the message and what you chose. The last 20 corrections go to the classifier as examples, and it follows them when something similar comes up. They stay on your computer; `/modelo olvidar` or the *Forget* button wipes them.
- **Works with your skills.** Claude Code already loads an installed skill when its description fits, with any model; the router never adds one to the prompt (doing that mid-conversation would empty the cache). When a skill guided the task and you correct the router to a cheaper model, the correction is saved "with skill X", so the classifier learns that this kind of task is enough for that model thanks to the skill. Only the skill's name is kept. You can write such a skill with skill-creator or [skill-distill](https://github.com/sybil-solutions/skill-distill) (using a cheaper model as the student) and install it in `~/.claude/skills`; installing it is up to you.
- **Test a cheaper model before trusting it (`/modelo probar`).** After a task went well, `/modelo probar sonnet` (or `haiku`) shows what a test would cost; `/modelo probar sonnet go` asks the conversation's model to run 3 subagents on that model, each in its own git worktree, with your original message, and to compare them with its own result against a checklist. You decide: `/modelo probar ok` saves a "tested 3/3" decision that the classifier takes as a hint (not a rule) for similar tasks, and it expires when that model's version changes; `/modelo probar no` saves nothing. What the test costs is shown apart from Spend. Claude Code only, never in the background, with Claude Code's own permissions. Risky tasks and tasks with effects outside the repository (deploys, email, databases) are not tested.
- **Shows what you save.** The menu's *Spend* row says what this conversation has cost so far (classifier included) and what it would have cost always on Opus, at list prices.
- **Claude chat and Cowork — the `model-advisor` skill.** It tells you in one line which model and effort to pick, and writes a handoff for a new conversation when switching mid-way would be expensive. In Cowork, the `haiku-reader` subagent does long reading on Haiku (experimental: Cowork's docs don't say yet whether it honors the subagent's model).

![Suggestion with the cost of switching](docs/img/en/band.svg)

![When it switches by itself and when it asks](docs/img/en/flow.svg)

## Install

**Claude Code, terminal:**

```
/plugin install model-router --marketplace LuisPuertollano/claude-model-router
```

Answer `y` to *Add marketplace?*, choose the *user* scope with Enter, and you'll see `Installed model-router. Plugin is now active.` From a shell:

```bash
claude plugin install model-router --marketplace LuisPuertollano/claude-model-router
```

**Desktop app, Chat and Cowork:** click **+** next to the prompt box → **Plugins** → **Add marketplace** with `LuisPuertollano/claude-model-router` → **Add plugin**.

**Optional, to make the advisor proactive in Chat and Cowork**, paste this into claude.ai → Settings → Profile → personal preferences:

```
At the start of each new task, use the model-advisor skill to tell me in one line which Claude model and effort level fit it. If switching mid-conversation would re-process a long context, suggest a new conversation with a handoff instead.
```

## Use (Claude Code)

| Control | Effect (this conversation only) |
| --- | --- |
| Mode: *App's model* | Off: the model picked in the app is used. |
| Mode: *Suggest* | Shows the suggestion; nothing changes until you press *Switch*. |
| Mode: *Auto* | Picks on the first message and whenever the cache has expired; otherwise only suggests upgrades, with their cost. |
| Pin: *Opus…* | Pins that model in this conversation. |
| Effort: *low … max* | Sets the effort only. With a model chosen it keeps that model (no re-processing); with none it pins nothing and applies to the app's model. `/modelo high` does the same. |
| Palette: ▭ ▭ ▭ ▭ ▭ ▭ (six swatches beside the title) | Colours of the router's menu only, not the rest of the app: from lightest to darkest: light, light cream, sage green, dark cream, dark or night blue. The active one shows a ✓; press it again to go back to the app's colours. Applies to all conversations. |
| Language: *ES · EN · DE · FR* | Language of the mod (all conversations). |
| `/modelo opus high` | Pins model and effort. |
| `/modelo libre` | Back to the app's model. |
| `/modelo idioma de` | Changes the language. |
| *Spend* row | This conversation's cost vs. always Opus, and how many of your decisions it learns from. |
| `/modelo olvidar` | Forgets your learned decisions and the log (also the *Forget* button). |
| `/modelo log` | The router's latest decisions: model, effort, applied, suggested or kept, and why. |
| `/modelo bench` | Measures the classifier on 39 published cases (about one cent of Haiku). |
| `/modelo probar sonnet` · `… go` · `ok` · `no` | Tests the last task on a cheaper model: shows the cost, runs 3 subagents in worktrees, then saves "tested 3/3" only with your `ok`. |

A dot (•) on the button means a suggestion is waiting. The mod's language starts from Claude Code's `language` setting.

The full decision tree, with diagrams: [DECISION-TREE.md](DECISION-TREE.md). Models your account cannot use (Fable, for instance) are detected once and replaced by the next one down.

## Cost

Each classified message costs one short Haiku 5.5 call: about $0.00015, and about 1.6 s before the message is sent (measured: 39 of 39 published cases routed as Anthropic's guide says). How each claim was checked, and how to repeat it: [docs/verification.md](docs/verification.md). Short replies ("yes", "do it") aren't classified. With the router off, no call is made.

## Limits

- The button and menu exist only in **Claude Code**. In Chat and Cowork nothing can change the conversation's model, so there the plugin advises and you switch.
- The app's model picker doesn't change its look; the model in use is the one the router's button shows.
- Cost estimates use list prices; on a subscription it counts in tokens, not money.
- Turning the router off mid-conversation brings back the app's model, which also re-processes the context. The mod warns you.

## Compared with similar plugins

What each README says (checked 2026-12-01; "—" means it does not say). Pick the one that fits how you work.

| | model-router | [AutoMode](https://github.com/mralexivy/AutoMode) | [laya-router](https://github.com/marcreichel/laya-router) |
| --- | --- | --- | --- |
| How it classifies | One Haiku call | Rules plus 2–4 Haiku judge calls | A local classifier (Docker service) |
| Switches mid-conversation | Only when it costs nothing extra (first message, expired cache); otherwise suggests | Yes, and shows when a switch pays back | No: first prompt only; later it suggests |
| Risk floor | Yes: Opus, high effort | Yes | — |
| Spend shown | Against always Opus | Against the starting model | — |
| Learns from your corrections | Yes, your last 20 | Learns from its own sessions | Logs your `/model` switches for calibration |
| Published benchmark | 39 cases, [results](docs/verification.md) | Yes | — |
| Extra to install | Nothing | Nothing | Docker |
| Chat and Cowork | Advisor skill | — | — |

## License

MIT
