# model-router

[English](README.md) · [Español](README.es.md) · **Deutsch** · [Français](README.fr.md) · [Website](https://luispuertollano.github.io/claude-model-router/)

**Das passende Claude-Modell und der passende Aufwand für jede Unterhaltung, nach Anthropics Leitfaden, ohne deinen Kontext heimlich neu zu verarbeiten.**

![Das Menü des Routers in Claude Code](docs/img/shots/menu-app.png)

<img src="docs/img/shots/menu-sage.png" alt="Palette Salbeigrün" width="49%"> <img src="docs/img/shots/menu-night.png" alt="Palette Nachtblau" width="49%">

![Terminal, Nachtblau](docs/img/shots/term-night.png)
![Terminal, dunkles Creme](docs/img/shots/term-cream.png)

*Echte Screenshots (Menü auf Spanisch). Desktop-App: Farben der App, Salbeigrün und Nachtblau. Terminal (Claude Code CLI): Nachtblau und dunkles Creme.*

Die meisten nutzen für alles dasselbe Modell und denselben Aufwand: Bei Einfachem zahlen sie zu viel, bei Schwierigem reicht es nicht. Dieses Plugin löst das:

- **Claude Code: ein Knopf `↯ Router ▾` neben der Modellauswahl.** Er öffnet ein Menü über dem Eingabefeld: *Modus* (Modell der App, *Vorschlagen*, *Auto*), Haiku, Sonnet, Opus oder Fable *fixieren*, *Aufwand* (low → max) und *Sprache* (ES, EN, DE, FR). Jede Unterhaltung merkt sich ihren Modus; neue starten aus.
- **Haiku ordnet deine Nachricht ein**, nach den Regeln von Anthropics [*Which Claude model should you build with?*](https://claude.dev/blog/which-claude-model-should-you-build-with/): Haiku für Einfaches und Wiederkehrendes, Sonnet für klar Umrissenes, Opus als Standard, Fable nur für ehrgeizige, offene Arbeit. Der Aufwand ergibt sich aus vier Fragen: Hin und her? `low` · Teurer Fehler? `high` · Lange kritische Arbeit? `xhigh` · sonst `medium`.
- **Keine versteckten Kosten.** Ein Modellwechsel mitten in der Unterhaltung verarbeitet den ganzen Kontext neu, weil der Cache zu jedem Modell gehört. Deshalb wechselt die Mod nur von selbst, wenn es nichts extra kostet: bei der **ersten Nachricht** oder wenn der Cache abgelaufen ist (er lebt 5 Minuten oder 1 Stunde, jede Anfrage sagt, welches). Sonst **schlägt sie vor**, zeigt die Token-Kosten und ändert nichts, bis du *Wechseln* drückst. Zwei Ausnahmen, beide aus [claude-router](https://github.com/alexei-led/claude-router): In *Auto* wechselt sie mitten in der Aufgabe von selbst nach unten, wenn sich der Cache des neuen Modells bezahlt macht, bevor die Serie meist endet (eine Serie von Befehlen und Prüfungen, bei der der Klassifizierer zu 90 % sicher ist, ein erfolgreiches Bash ohne spätere Änderung, mindestens 8 Anfragen seit dem letzten Wechsel, und nach höchstens 6 Anfragen zurückgeholt); und sie wechselt eine Stufe **nach oben**, wenn Bash oder Edit nach einer Änderung denselben Fehler wiederholen. Ein Vorschlag nach unten sagt auch, nach wie vielen Anfragen er sich zurückholt.
- **Befehle und Prüfungen mit Haiku.** Eine Nachricht, die nur schon festgelegte Befehle oder Prüfungen ausführt (Tests, Build, Linter, eine gegebene Liste von Schritten), geht an Haiku mit hohem Aufwand, wenn der Klassifizierer zu mindestens 80 % sicher ist und die Arbeit niedrigen oder mittleren Aufwand hat. Solche Serien dauern viele Anfragen, also holt Haiku seinen Cache-Schreibvorgang zurück. Fängt die Serie an, Dateien zu ändern, kehrt Auto zum vorherigen Modell zurück. Die Risiko-Untergrenze gilt weiter, auch für kurze Nachrichten, Fortsetzungen und Subagenten.
- **Risiko-Untergrenze.** Wäre ein Fehler schwer rückgängig zu machen (Produktion oder Deploys, echte Daten löschen oder migrieren, Sicherheit, Zugangsdaten, Geld, Verträge, Steuern, Rechtliches oder Medizinisches), wählt er nie weniger als **Opus mit hohem Aufwand**. Der Klassifizierer markiert es, und Schlüsselwörter in vier Sprachen fangen es ab, falls nicht. Ein von Hand gewähltes Modell hat weiter Vorrang.
- **Günstigere Subagenten.** In *Auto* läuft Explore auf Haiku, andere allgemeine Subagenten werden eingeordnet, nie über dem Modell der Unterhaltung. Was sie verbrauchen, zählt in *Kosten*.
- **Lernt deine Ziele.** Wenn du ihn korrigierst (ein anderes Modell festlegst oder bei einem Vorschlag in der ersten Nachricht *Beibehalten* wählst), speichert er den Anfang der Nachricht und deine Wahl. Die letzten 20 Korrekturen gehen als Beispiele an den Klassifizierer, der ihnen bei Ähnlichem folgt. Sie bleiben auf deinem Rechner; `/modelo olvidar` oder der Knopf *Vergessen* löscht sie.
- **Arbeitet mit deinen Skills.** Claude Code lädt einen installierten Skill schon selbst, wenn seine Beschreibung passt, mit jedem Modell; der Router fügt nie einen in den Prompt ein (mitten in der Unterhaltung würde das den Cache leeren). Wenn ein Skill die Aufgabe geführt hat und du den Router auf ein günstigeres Modell korrigierst, wird die Korrektur „mit Skill X“ gespeichert, und der Klassifizierer lernt, dass für diese Art Aufgabe dank des Skills dieses Modell reicht. Gespeichert wird nur der Name des Skills. Einen solchen Skill kannst du mit skill-creator oder [skill-distill](https://github.com/sybil-solutions/skill-distill) (mit einem günstigeren Modell als Schüler) erstellen und in `~/.claude/skills` installieren; die Installation machst du selbst.
- **Ein günstigeres Modell testen, bevor du ihm vertraust (`/modelo probar`).** Nach einer gelungenen Aufgabe zeigt `/modelo probar sonnet` (oder `haiku`), was ein Test kosten würde; `/modelo probar sonnet go` bittet das Modell der Unterhaltung, 3 Subagenten mit diesem Modell zu starten, jeden in seinem eigenen Git-Worktree, mit deiner ursprünglichen Nachricht, und sie anhand einer Checkliste mit seinem eigenen Ergebnis zu vergleichen. Du entscheidest: `/modelo probar ok` speichert eine Entscheidung „getestet 3/3“, die der Klassifizierer als Hinweis (keine Regel) für ähnliche Aufgaben nimmt; sie verfällt, wenn sich die Version dieses Modells ändert. `/modelo probar no` speichert nichts. Die Kosten des Tests stehen getrennt von den *Kosten*. Nur in Claude Code, nie im Hintergrund, mit den Berechtigungen von Claude Code. Riskante Aufgaben und solche mit Wirkung außerhalb des Repositorys (Deployments, E-Mails, Datenbanken) werden nicht getestet.
- **Zeigt, was du sparst.** Die Zeile *Kosten* im Menü zeigt, was diese Unterhaltung bisher gekostet hat (Klassifizierer inklusive) und was sie immer mit Opus gekostet hätte, zu Listenpreisen.
- **Claude-Chat und Cowork: der Skill `model-advisor`.** Er sagt dir in einer Zeile, welches Modell und welcher Aufwand passen, und schreibt eine Übergabe für eine neue Unterhaltung, wenn ein Wechsel mittendrin teuer wäre. In Cowork übernimmt der Subagent `haiku-reader` das lange Lesen auf Haiku (experimentell: Coworks Dokumentation sagt noch nicht, ob das Modell des Subagenten beachtet wird).

![Vorschlag mit den Kosten eines Wechsels](docs/img/de/band.svg)

![Wann es von selbst wechselt und wann es fragt](docs/img/de/flow.svg)

## Installation

**Claude Code, Terminal:**

```
/plugin install model-router --marketplace LuisPuertollano/claude-model-router
```

Beantworte *Add marketplace?* mit `y`, wähle mit Enter den Bereich *user*, dann erscheint `Installed model-router. Plugin is now active.` Aus einer Shell:

```bash
claude plugin install model-router --marketplace LuisPuertollano/claude-model-router
```

**Desktop-App, Chat und Cowork:** Klicke auf **+** neben dem Eingabefeld → **Plugins** → **Add marketplace** mit `LuisPuertollano/claude-model-router` → **Add plugin**.

**Optional, damit der Berater in Chat und Cowork von selbst hilft**, füge das unter claude.ai → Einstellungen → Profil → persönliche Präferenzen ein:

```
Nutze zu Beginn jeder neuen Aufgabe den Skill model-advisor, um mir in einer Zeile zu sagen, welches Claude-Modell und welcher Aufwand passen. Würde ein Wechsel mitten in der Unterhaltung einen langen Kontext neu verarbeiten, schlage stattdessen eine neue Unterhaltung mit Übergabe vor.
```

## Bedienung (Claude Code)

| Steuerung | Wirkung (nur diese Unterhaltung) |
| --- | --- |
| Modus: *Modell der App* | Aus: es gilt das in der App gewählte Modell. |
| Modus: *Vorschlagen* | Zeigt den Vorschlag; nichts ändert sich ohne *Wechseln*. |
| Modus: *Auto* | Wählt bei der ersten Nachricht und wenn der Cache abgelaufen ist; sonst nur Vorschläge nach oben, mit Kosten. |
| Fixieren: *Opus…* | Fixiert dieses Modell in dieser Unterhaltung. |
| Aufwand: *low … max* | Ändert nur den Aufwand. Mit gewähltem Modell bleibt es (keine Neuverarbeitung); ohne Modell wird nichts fixiert und der Aufwand gilt für das Modell der App. `/modelo high` tut dasselbe. |
| Palette: ▭ ▭ ▭ ▭ ▭ ▭ (sechs Farbfelder neben dem Titel) | Farben nur des Router-Menüs, nicht der übrigen App: von hell nach dunkel: hell, Creme hell, Salbeigrün, Creme dunkel, dunkel oder Nachtblau. Die aktive trägt ein ✓; erneut drücken stellt die Farben der App wieder her. Gilt für alle Unterhaltungen. |
| Sprache: *ES · EN · DE · FR* | Sprache der Mod (alle Unterhaltungen). |
| `/modelo opus high` | Fixiert Modell und Aufwand. |
| `/modelo libre` | Zurück zum Modell der App. |
| `/modelo idioma de` | Ändert die Sprache. |
| Zeile *Kosten* | Kosten dieser Unterhaltung gegenüber immer Opus, und aus wie vielen deiner Entscheidungen er lernt. |
| `/modelo olvidar` | Vergisst deine gelernten Entscheidungen und das Protokoll (auch der Knopf *Vergessen*). |
| `/modelo log` | Die letzten Entscheidungen des Routers: Modell, Aufwand, angewendet, vorgeschlagen oder unverändert, und warum. |
| `/modelo bench` | Misst den Klassifizierer an 39 veröffentlichten Fällen (etwa ein Cent Haiku). |
| `/modelo probar sonnet` · `… go` · `ok` · `no` | Testet die letzte Aufgabe mit einem günstigeren Modell: zeigt die Kosten, startet 3 Subagenten in Worktrees und speichert „getestet 3/3“ nur mit deinem `ok`. |

Ein Punkt (•) auf dem Knopf zeigt einen offenen Vorschlag. Die Sprache der Mod richtet sich zunächst nach der Einstellung `language` von Claude Code.

Der vollständige Entscheidungsbaum mit Diagrammen: [DECISION-TREE.md](DECISION-TREE.md#deutsch). Modelle, die dein Konto nicht nutzen kann (etwa Fable), werden einmal erkannt und durch das nächstniedrigere ersetzt.

## Kosten

Jede eingeordnete Nachricht kostet einen kurzen Aufruf von Haiku 5.5: etwa 0,00015 $ und etwa 1,6 s, bevor sie gesendet wird (gemessen: 39 von 39 veröffentlichten Fällen wie im Leitfaden von Anthropic). Wie alles geprüft wurde und wie man es wiederholt: [docs/verification.md](docs/verification.md). Kurze Antworten („ja“, „mach“) werden nicht eingeordnet. Bei ausgeschaltetem Router gibt es keinen Aufruf.

## Grenzen

- Knopf und Menü gibt es nur in **Claude Code**. In Chat und Cowork kann nichts das Modell der Unterhaltung ändern: dort berät das Plugin, und du wechselst.
- Die Modellauswahl der App ändert ihr Aussehen nicht; genutzt wird das Modell, das der Router-Knopf zeigt.
- Die Kostenschätzung nutzt Listenpreise; im Abo zählt sie in Tokens, nicht in Geld.
- Den Router mitten in der Unterhaltung auszuschalten bringt das Modell der App zurück und verarbeitet den Kontext ebenfalls neu. Die Mod warnt davor.

## Im Vergleich mit ähnlichen Plugins

Was das README des jeweiligen Projekts sagt (geprüft am 2026-12-01; „—“ heißt: steht dort nicht). Nimm das, was zu deiner Arbeitsweise passt.

| | model-router | [AutoMode](https://github.com/mralexivy/AutoMode) | [laya-router](https://github.com/marcreichel/laya-router) |
| --- | --- | --- | --- |
| Wie es einordnet | Ein Haiku-Aufruf | Regeln und 2–4 Haiku-Aufrufe als Richter | Ein lokaler Klassifizierer (Docker-Dienst) |
| Wechselt mitten in der Unterhaltung | Nur wenn es nichts extra kostet (erste Nachricht, abgelaufener Cache); sonst Vorschlag | Ja, und zeigt, wann es sich lohnt | Nein: nur die erste Nachricht; danach Vorschläge |
| Risiko-Untergrenze | Ja: Opus, hoher Aufwand | Ja | — |
| Angezeigte Kosten | Gegenüber immer Opus | Gegenüber dem Startmodell | — |
| Lernt aus deinen Korrekturen | Ja, deine letzten 20 | Lernt aus eigenen Sitzungen | Protokolliert deine `/model`-Wechsel zur Kalibrierung |
| Veröffentlichter Benchmark | 39 Fälle, [Ergebnisse](docs/verification.md) | Ja | — |
| Zusätzlich zu installieren | Nichts | Nichts | Docker |
| Chat und Cowork | Berater-Skill | — | — |

## Lizenz

MIT
