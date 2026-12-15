# model-router

[English](README.md) · [Español](README.es.md) · [Deutsch](README.de.md) · **Français** · [Site](https://luispuertollano.github.io/claude-model-router/)

**Le bon modèle Claude et le bon effort pour chaque conversation, selon le guide d’Anthropic, sans retraiter ton contexte dans ton dos.**

![Le menu du routeur dans Claude Code](docs/img/shots/menu-app.png)

<img src="docs/img/shots/menu-sage.png" alt="Palette vert sauge" width="49%"> <img src="docs/img/shots/menu-night.png" alt="Palette bleu nuit" width="49%">

![Terminal, bleu nuit](docs/img/shots/term-night.png)
![Terminal, crème foncé](docs/img/shots/term-cream.png)

*Vraies captures (menu en espagnol). App de bureau : couleurs de l’app, vert sauge et bleu nuit. Terminal (Claude Code CLI) : bleu nuit et crème foncé.*

La plupart des gens utilisent le même modèle et le même effort pour tout : ils paient trop pour le simple et manquent de puissance pour le difficile. Ce plugin règle ça :

- **Claude Code : un bouton `↯ Routeur ▾` près du sélecteur de modèle.** Il ouvre un menu au-dessus de la zone de saisie : *Mode* (modèle de l’app, *Suggérer*, *Auto*), *Fixer* Haiku, Sonnet, Opus ou Fable, *Effort* (low → max) et *Langue* (ES, EN, DE, FR). Chaque conversation retient son mode ; les nouvelles démarrent désactivées.
- **Haiku classe ton message** avec les règles de [*Which Claude model should you build with?*](https://claude.dev/blog/which-claude-model-should-you-build-with/) d’Anthropic : Haiku pour le simple et répétitif, Sonnet pour le cadré, Opus par défaut, Fable seulement pour le travail ambitieux et ouvert. L’effort découle de quatre questions : allers-retours ? `low` · erreur coûteuse ? `high` · long travail critique ? `xhigh` · sinon `medium`.
- **Pas de coûts cachés.** Changer de modèle en cours de conversation retraite tout le contexte, car le cache appartient à chaque modèle. Le mod ne change donc tout seul que quand ça ne coûte rien de plus : au **premier message**, ou quand le cache a expiré (il vit 5 minutes ou 1 heure, et chaque requête dit lequel). Sinon il **suggère**, montre les tokens que ça coûterait et ne change rien tant que tu n’appuies pas sur *Changer*. Deux exceptions, toutes deux de [claude-router](https://github.com/alexei-led/claude-router) : en *Auto*, il descend tout seul en cours de tâche quand le cache du nouveau modèle se rentabilise avant que la série ne finisse d’habitude (une série de commandes et de vérifications dont le classifieur est sûr à 90 %, un Bash réussi sans modification après, au moins 8 requêtes depuis le dernier changement, et rentabilisé en 6 requêtes au plus) ; et il **monte** d’un niveau quand Bash ou Edit répètent la même erreur après une modification. Une suggestion de descendre dit aussi en combien de requêtes elle se rentabilise.
- **Commandes et vérifications avec Haiku.** Un message qui ne fait qu’exécuter des commandes ou des vérifications déjà dites (les tests, la compilation, le linter, une liste d’étapes) va à Haiku avec un effort élevé quand le classifieur est sûr à au moins 80 % et que le travail est d’effort faible ou moyen. Ces séries durent beaucoup de requêtes, donc Haiku rentabilise l’écriture de son cache. Si la série commence à modifier des fichiers, Auto revient au modèle d’avant. Le plancher de risque continue de primer, aussi pour les messages courts, les continuations et les sous-agents.
- **Plancher de risque.** Quand une erreur serait difficile à défaire (production ou déploiements, supprimer ou migrer des données réelles, sécurité, identifiants, argent, contrats, impôts, questions juridiques ou médicales), il ne choisit jamais moins qu’**Opus en effort élevé**. Le classifieur le signale, et des mots-clés en quatre langues le repèrent sinon. Le modèle que tu choisis à la main garde la priorité.
- **Sous-agents moins chers.** En *Auto*, Explore tourne sur Haiku et les autres sous-agents génériques sont classés, jamais au-dessus du modèle de la conversation. Ce qu’ils dépensent compte dans *Coût*.
- **Apprend tes objectifs.** Quand tu le corriges (tu fixes un autre modèle, ou tu choisis *Garder* quand il propose de changer au premier message), il garde le début du message et ton choix. Les 20 dernières corrections vont au classifieur comme exemples, et il les suit quand quelque chose de semblable arrive. Elles restent sur ton ordinateur ; `/modelo olvidar` ou le bouton *Oublier* les efface.
- **Fonctionne avec tes skills.** Claude Code charge déjà tout seul la skill installée dont la description correspond, avec n’importe quel modèle ; le routeur n’en ajoute jamais au prompt (le faire en cours de conversation viderait le cache). Quand une skill a guidé la tâche et que tu corriges le routeur vers un modèle moins cher, la correction est gardée « avec la skill X », et le classifieur apprend que pour ce genre de tâche ce modèle suffit grâce à la skill. Seul le nom de la skill est gardé. Tu peux créer une telle skill avec skill-creator ou [skill-distill](https://github.com/sybil-solutions/skill-distill) (avec un modèle moins cher comme élève) et l’installer dans `~/.claude/skills` ; l’installer, c’est à toi.
- **Teste un modèle moins cher avant de lui faire confiance (`/modelo probar`).** Après une tâche réussie, `/modelo probar sonnet` (ou `haiku`) montre ce que coûterait un test ; `/modelo probar sonnet go` demande au modèle de la conversation de lancer 3 sous-agents sur ce modèle, chacun dans son worktree git, avec ton message d’origine, et de les comparer à son propre résultat avec une liste de vérifications. C’est toi qui décides : `/modelo probar ok` enregistre une décision « testé 3/3 » que le classifieur prend comme indice (pas comme règle) pour les tâches semblables, et qui expire quand la version de ce modèle change ; `/modelo probar no` n’enregistre rien. Le coût du test apparaît à part du *Coût*. Seulement dans Claude Code, jamais en arrière-plan, avec les permissions de Claude Code. Les tâches risquées et celles qui agissent hors du dépôt (déploiements, e-mails, bases de données) ne sont pas testées.
- **Montre ce que tu économises.** La ligne *Coût* du menu indique ce qu’a coûté cette conversation (classifieur compris) et ce qu’elle aurait coûté toujours avec Opus, aux prix publics.
- **Chat et Cowork : la skill `model-advisor`.** Elle te dit en une ligne quel modèle et quel effort choisir, et rédige un passage de relais vers une nouvelle conversation quand changer en cours coûterait cher. Dans Cowork, le sous-agent `haiku-reader` fait la lecture longue sur Haiku (expérimental : la doc de Cowork ne dit pas encore s’il respecte le modèle du sous-agent).

![Suggestion avec le coût du changement](docs/img/fr/band.svg)

![Quand il change tout seul et quand il demande](docs/img/fr/flow.svg)

## Installation

**Claude Code, terminal :**

```
/plugin install model-router --marketplace LuisPuertollano/claude-model-router
```

Réponds `y` à *Add marketplace?*, choisis la portée *user* avec Entrée et tu verras `Installed model-router. Plugin is now active.` Depuis un shell :

```bash
claude plugin install model-router --marketplace LuisPuertollano/claude-model-router
```

**App de bureau, Chat et Cowork :** clique sur **+** à côté de la zone de saisie → **Plugins** → **Add marketplace** avec `LuisPuertollano/claude-model-router` → **Add plugin**.

**Optionnel, pour que le conseiller agisse de lui-même dans Chat et Cowork**, colle ceci dans claude.ai → Paramètres → Profil → préférences personnelles :

```
Au début de chaque nouvelle tâche, utilise la skill model-advisor pour me dire en une ligne quel modèle Claude et quel niveau d’effort conviennent. Si changer en cours de conversation retraitait un long contexte, propose plutôt une nouvelle conversation avec un passage de relais.
```

## Utilisation (Claude Code)

| Contrôle | Effet (cette conversation seulement) |
| --- | --- |
| Mode : *Modèle de l’app* | Désactivé : le modèle choisi dans l’app est utilisé. |
| Mode : *Suggérer* | Montre la suggestion ; rien ne change sans *Changer*. |
| Mode : *Auto* | Choisit au premier message et quand le cache a expiré ; sinon ne suggère que de monter, avec le coût. |
| Fixer : *Opus…* | Fixe ce modèle dans cette conversation. |
| Effort : *low … max* | Change seulement l’effort. Avec un modèle choisi, il le garde (pas de retraitement) ; sans modèle, rien n’est fixé et l’effort s’applique au modèle de l’app. `/modelo high` fait de même. |
| Palette : ▭ ▭ ▭ ▭ ▭ ▭ (six pastilles à côté du titre) | Couleurs du seul menu du routeur, pas du reste de l’app : du plus clair au plus foncé : clair, crème clair, vert sauge, crème foncé, sombre ou bleu nuit. L’active porte un ✓ ; appuyer à nouveau revient aux couleurs de l’app. Vaut pour toutes les conversations. |
| Langue : *ES · EN · DE · FR* | Langue du mod (toutes les conversations). |
| `/modelo opus high` | Fixe modèle et effort. |
| `/modelo libre` | Revient au modèle de l’app. |
| `/modelo idioma fr` | Change la langue. |
| Ligne *Coût* | Coût de cette conversation face à toujours Opus, et de combien de tes décisions il apprend. |
| `/modelo olvidar` | Oublie tes décisions apprises et le journal (aussi le bouton *Oublier*). |
| `/modelo log` | Les dernières décisions du routeur : modèle, effort, appliqué, suggéré ou inchangé, et pourquoi. |
| `/modelo bench` | Mesure le classifieur sur 39 cas publiés (environ un centime de Haiku). |
| `/modelo probar sonnet` · `… go` · `ok` · `no` | Teste la dernière tâche avec un modèle moins cher : montre le coût, lance 3 sous-agents dans des worktrees et n’enregistre « testé 3/3 » qu’avec ton `ok`. |

Un point (•) sur le bouton signale une suggestion en attente. La langue du mod part du réglage `language` de Claude Code.

L’arbre de décision complet, avec schémas : [DECISION-TREE.md](DECISION-TREE.md#français). Les modèles que ton compte ne peut pas utiliser (Fable, par exemple) sont détectés une fois et remplacés par le suivant en dessous.

## Coût

Chaque message classé coûte un court appel à Haiku 5.5 : environ 0,00015 $, et environ 1,6 s avant l’envoi (mesuré : 39 cas publiés sur 39 routés comme le dit le guide d’Anthropic). Comment chaque point a été vérifié et comment le refaire : [docs/verification.md](docs/verification.md). Les réponses courtes (« oui », « vas-y ») ne sont pas classées. Routeur désactivé, aucun appel.

## Limites

- Le bouton et le menu n’existent que dans **Claude Code**. Dans Chat et Cowork, rien ne peut changer le modèle de la conversation : le plugin conseille et c’est toi qui changes.
- Le sélecteur de modèle de l’app ne change pas d’aspect ; le modèle utilisé est celui qu’indique le bouton du routeur.
- L’estimation de coût utilise les prix catalogue ; avec un abonnement, ça compte en tokens, pas en argent.
- Désactiver le routeur en cours de conversation rétablit le modèle de l’app, ce qui retraite aussi le contexte. Le mod prévient.

## Comparé aux plugins semblables

Ce que dit le README de chacun (vérifié le 2026-12-01 ; « — » veut dire qu’il ne le dit pas). Choisis celui qui convient à ta façon de travailler.

| | model-router | [AutoMode](https://github.com/mralexivy/AutoMode) | [laya-router](https://github.com/marcreichel/laya-router) |
| --- | --- | --- | --- |
| Comment il classe | Un appel à Haiku | Des règles et 2 à 4 appels à Haiku comme juge | Un classifieur local (service Docker) |
| Change en cours de conversation | Seulement quand ça ne coûte rien de plus (premier message, cache expiré) ; sinon il suggère | Oui, et montre quand ça vaut le coup | Non : premier message seulement ; ensuite il suggère |
| Plancher de risque | Oui : Opus, effort élevé | Oui | — |
| Coût affiché | Par rapport à toujours Opus | Par rapport au modèle de départ | — |
| Apprend de tes corrections | Oui, tes 20 dernières | Apprend de ses propres sessions | Note tes changements avec `/model` pour calibrer |
| Benchmark publié | 39 cas, [résultats](docs/verification.md) | Oui | — |
| À installer en plus | Rien | Rien | Docker |
| Chat et Cowork | Skill de conseil | — | — |

## Licence

MIT
