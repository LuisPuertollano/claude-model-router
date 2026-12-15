import type { Lang, Mode, Palette } from '../types'

export const LANGS: readonly Lang[] = ['es', 'en', 'de', 'fr']

/** Nombre del idioma, para pedir al clasificador el motivo en ese idioma. */
export const LANG_NAME: Record<Lang, string> = {
  es: 'Spanish',
  en: 'English',
  de: 'German',
  fr: 'French',
}

export type Strings = {
  modelLabel: string
  palette: Record<Palette, string>
  paletteOff: string
  router: string
  title: string
  modeRow: string
  pinRow: string
  effortRow: string
  langLabel: string
  mode: Record<Mode, string>
  pin: (model: string) => string
  toast: Record<Mode, string>
  toastPin: (model: string, effort: string, cost: string) => string
  toastLang: string
  toastEffort: (effort: string) => string
  unavailable: (wanted: string, used: string) => string
  offWarn: string
  subagent: (task: string, model: string) => string
  riskFloor: string
  suggested: string
  switchCost: (tokens: string, usd: string) => string
  payback: (n: number) => string
  runCheap: string
  toolErrors: (tool: string) => string
  runEdit: string
  logStreaks: (n: number, median: number) => string
  coldFree: string
  apply: string
  keep: string
  cmdMode: (mode: Mode) => string
  cmdFreed: string
  cmdPinned: (model: string, effort: string, cost: string) => string
  cmdLang: string
  appModel: string
  savingsRow: string
  savings: (usd: string, opusUsd: string, pct: number) => string
  learned: (n: number) => string
  tested: (n: number) => string
  trialSpend: (usd: string) => string
  trialUsage: string
  trialNoTask: string
  trialNotCheaper: (target: string, from: string) => string
  trialExcluded: string
  trialEstimate: (model: string, lo: string, hi: string, payback: number, target: string) => string
  trialStarted: (model: string) => string
  trialRunning: string
  trialNone: string
  trialSaved: (model: string) => string
  trialDropped: string
  forget: string
  forgotten: string
  logEmpty: string
  logTitle: (n: number) => string
  logOutcome: Record<'applied' | 'suggested' | 'kept', string>
  logFree: string
  status: (mode: Mode, now: string) => string
}

const es: Strings = {
  modelLabel: 'Modelo',
  palette: { light: 'Claro', dark: 'Oscuro', cream: 'Crema clara', creamDark: 'Crema oscura', sage: 'Verde salvia', night: 'Azul noche' },
  paletteOff: 'Colores de la app',
  router: 'Enrutador',
  title: 'Enrutador de modelo · solo esta conversación',
  modeRow: 'Modo',
  pinRow: 'Fijar',
  effortRow: 'Esfuerzo',
  langLabel: 'Idioma',
  mode: { off: "Modelo de la app", sugerir: 'Sugerir', auto: 'Auto' },
  pin: m => `Fijar ${m}`,
  toast: {
    off: 'Enrutador apagado en esta conversación: manda el modelo de la app.',
    sugerir: 'Sugerir, en esta conversación: nada cambia sin tu «Cambiar».',
    auto: 'Auto en esta conversación: elige en el primer mensaje; luego sugiere, salvo cuando bajar compensa o una herramienta falla una y otra vez.',
  },
  toastPin: (m, e, c) => `Esta conversación queda en ${m} · ${e}${c ? ` (${c})` : ''}.`,
  toastLang: 'Idioma: español',
  toastEffort: e => `Esfuerzo ${e}, con el modelo que elija la app.`,
  unavailable: (w, u) => `${w} no está disponible en tu cuenta: uso ${u}.`,
  offWarn: 'Ojo: al apagar vuelve el modelo de la app y se reprocesa el contexto.',
  subagent: (d, m) => `Subagente «${d}» → ${m}`,
  riskFloor: 'riesgo: mínimo Opus',
  suggested: 'Sugerido',
  switchCost: (k, usd) => `cambiar reprocesa ~${k} tokens de contexto (≈$${usd})`,
  payback: n => `se recupera en ~${n} ${n === 1 ? 'petición' : 'peticiones'}`,
  runCheap: 'órdenes y comprobaciones',
  toolErrors: tool => `${tool} repitió el mismo error tras una edición: sube un nivel`,
  runEdit: 'la racha de órdenes empezó a editar: vuelve al modelo de antes',
  logStreaks: (n, m) => `rachas de órdenes: ${n}, mediana ${m} peticiones`,
  coldFree: 'la caché ya caducó: cambiar no cuesta más',
  apply: 'Cambiar',
  keep: 'Seguir igual',
  cmdMode: m =>
    ({
      auto: 'model-router en modo auto en esta conversación: elige en el primer mensaje; después sugiere, salvo cuando bajar compensa o una herramienta falla una y otra vez.',
      sugerir: 'model-router en modo sugerir en esta conversación: nada cambia sin «Cambiar».',
      off: 'model-router apagado en esta conversación: manda el modelo de la app.',
    })[m],
  cmdFreed: 'model-router: modelo liberado en esta conversación; vuelve a mandar el de la app.',
  cmdPinned: (m, e, c) => `model-router: esta conversación queda en ${m} · ${e}${c ? ` (${c})` : ''}. /modelo libre para soltarlo.`,
  cmdLang: 'model-router: idioma cambiado a español.',
  savingsRow: 'Gasto',
  savings: (u, o, p) => `esta conversación $${u} · siempre con Opus $${o}${p > 0 ? ` · ahorras ${p}%` : p < 0 ? ` · ${-p}% más` : ''}`,
  learned: n => `aprende de ${n} ${n === 1 ? 'decisión tuya' : 'decisiones tuyas'}`,
  tested: n => `(${n} ${n === 1 ? 'probada' : 'probadas'})`,
  trialSpend: u => `pruebas $${u}`,
  trialUsage: 'model-router: /modelo probar sonnet|haiku enseña lo que costaría probar la última tarea con ese modelo; luego /modelo probar sonnet go la lanza, y /modelo probar ok|no da tu veredicto.',
  trialNoTask: 'model-router: no hay una tarea clasificada en esta conversación que probar. Enciende el enrutador (Sugerir o Auto) y hazla primero.',
  trialNotCheaper: (t, f) => `model-router: ${t} no es más barato que el modelo que hizo la tarea (${f}). Solo se prueba hacia abajo.`,
  trialExcluded: 'model-router: esta tarea no se prueba: tiene riesgo o efectos fuera del repositorio (despliegues, correos, bases de datos), y repetirla 3 veces no es seguro.',
  trialEstimate: (m, lo, hi, p, t) =>
    `model-router: probar ${m} lanza 3 subagentes con ${m}, cada uno en su worktree, con tu mensaje original; luego el modelo de la conversación los compara con una lista de comprobaciones y tú decides.\n` +
    `Coste estimado: $${lo}–$${hi} (3 pruebas + la comparación), aparte del gasto.${p === 1 ? ' Compensa desde la primera repetición.' : p > 1 ? ` Compensa si esta tarea se repite unas ${p} veces.` : ''}\n` +
    `Para lanzarla: /modelo probar ${t} go`,
  trialStarted: m => `model-router: prueba con ${m} en marcha. Al terminar, decide con /modelo probar ok o /modelo probar no.`,
  trialRunning: 'model-router: ya hay una prueba en marcha. Decide con /modelo probar ok o /modelo probar no.',
  trialNone: 'model-router: no hay ninguna prueba en marcha.',
  trialSaved: m => `model-router: guardado como decisión «probado 3/3» con ${m}. El clasificador la usa como pista para tareas parecidas; caduca si cambia la versión del modelo. /modelo olvidar la borra.`,
  trialDropped: 'model-router: prueba descartada; no se guarda nada.',
  forget: 'Olvidar',
  forgotten: 'model-router: he olvidado tus decisiones y el registro; el enrutador vuelve a seguir solo la guía.',
  logEmpty: 'model-router: aún no hay decisiones registradas.',
  logTitle: n => `model-router: últimas decisiones (de ${n} guardadas en este equipo)`,
  logOutcome: { applied: 'aplicado', suggested: 'sugerido', kept: 'sin cambio' },
  logFree: 'gratis',
  appModel: 'el de la app',
  status: (mode, now) =>
    `model-router · esta conversación · modo ${mode} · modelo: ${now}\n` +
    '/modelo auto | sugerir | off   — modo (solo aquí)\n' +
    '/modelo opus high              — fija modelo y esfuerzo aquí\n' +
    '/modelo libre                  — vuelve al modelo de la app\n' +
    '/modelo idioma es|en|de|fr     — idioma de la mod' +
    '\n/modelo probar sonnet|haiku    — prueba la última tarea con un modelo más barato' +
    '\n/modelo olvidar                — olvida tus decisiones aprendidas',
}

const en: Strings = {
  modelLabel: 'Model',
  palette: { light: 'Light', dark: 'Dark', cream: 'Light cream', creamDark: 'Dark cream', sage: 'Sage green', night: 'Night blue' },
  paletteOff: 'App colours',
  router: 'Router',
  title: 'Model router · this conversation only',
  modeRow: 'Mode',
  pinRow: 'Pin',
  effortRow: 'Effort',
  langLabel: 'Language',
  mode: { off: "App's model", sugerir: 'Suggest', auto: 'Auto' },
  pin: m => `Pin ${m}`,
  toast: {
    off: "Router off in this conversation: the app's model is used.",
    sugerir: 'Suggest, in this conversation: nothing changes until you press “Switch”.',
    auto: 'Auto in this conversation: picks on the first message, then suggests, except when moving down pays off or a tool keeps failing.',
  },
  toastPin: (m, e, c) => `This conversation now runs on ${m} · ${e}${c ? ` (${c})` : ''}.`,
  toastLang: 'Language: English',
  toastEffort: e => `Effort ${e}, with whichever model the app picks.`,
  unavailable: (w, u) => `${w} is not available on your account: using ${u}.`,
  offWarn: "Heads up: turning it off brings back the app's model and re-processes the context.",
  subagent: (d, m) => `Subagent “${d}” → ${m}`,
  riskFloor: 'risky: at least Opus',
  suggested: 'Suggested',
  switchCost: (k, usd) => `switching re-processes ~${k} context tokens (≈$${usd})`,
  payback: n => `pays back in ~${n} ${n === 1 ? 'request' : 'requests'}`,
  runCheap: 'commands and checks',
  toolErrors: tool => `${tool} repeated the same error after an edit: one level up`,
  runEdit: 'the command run started editing: back to the previous model',
  logStreaks: (n, m) => `command runs: ${n}, median ${m} requests`,
  coldFree: 'the cache has expired: switching costs nothing extra',
  apply: 'Switch',
  keep: 'Keep',
  cmdMode: m =>
    ({
      auto: 'model-router set to auto in this conversation: picks on the first message, then suggests, except when moving down pays off or a tool keeps failing.',
      sugerir: 'model-router set to suggest in this conversation: nothing changes until you press “Switch”.',
      off: "model-router off in this conversation: the app's model is used.",
    })[m],
  cmdFreed: "model-router: model released in this conversation; the app's model is used again.",
  cmdPinned: (m, e, c) => `model-router: this conversation now runs on ${m} · ${e}${c ? ` (${c})` : ''}. /modelo libre to release it.`,
  cmdLang: 'model-router: language set to English.',
  savingsRow: 'Spend',
  savings: (u, o, p) => `this conversation $${u} · always Opus $${o}${p > 0 ? ` · you save ${p}%` : p < 0 ? ` · ${-p}% more` : ''}`,
  learned: n => `learns from ${n} ${n === 1 ? 'decision' : 'decisions'} of yours`,
  tested: n => `(${n} tested)`,
  trialSpend: u => `tests $${u}`,
  trialUsage: 'model-router: /modelo probar sonnet|haiku shows what testing the last task on that model would cost; then /modelo probar sonnet go runs it, and /modelo probar ok|no gives your verdict.',
  trialNoTask: 'model-router: there is no classified task in this conversation to test. Turn the router on (Suggest or Auto) and do the task first.',
  trialNotCheaper: (t, f) => `model-router: ${t} is not cheaper than the model that did the task (${f}). Only cheaper models are tested.`,
  trialExcluded: 'model-router: this task is not tested: it is risky or has effects outside the repository (deploys, email, databases), and repeating it 3 times is not safe.',
  trialEstimate: (m, lo, hi, p, t) =>
    `model-router: testing ${m} runs 3 subagents on ${m}, each in its own worktree, with your original message; then the conversation's model compares them against a checklist and you decide.\n` +
    `Estimated cost: $${lo}–$${hi} (3 trials + the comparison), apart from Spend.${p === 1 ? ' Worth it from the first repeat.' : p > 1 ? ` Worth it if this task repeats about ${p} times.` : ''}\n` +
    `To run it: /modelo probar ${t} go`,
  trialStarted: m => `model-router: test on ${m} running. When it ends, decide with /modelo probar ok or /modelo probar no.`,
  trialRunning: 'model-router: a test is already running. Decide with /modelo probar ok or /modelo probar no.',
  trialNone: 'model-router: no test is running.',
  trialSaved: m => `model-router: saved as a "tested 3/3" decision on ${m}. The classifier uses it as a hint for similar tasks; it expires when the model version changes. /modelo olvidar wipes it.`,
  trialDropped: 'model-router: test dropped; nothing is saved.',
  forget: 'Forget',
  forgotten: 'model-router: your decisions and the log are forgotten; the router follows the guide alone again.',
  logEmpty: 'model-router: no decisions logged yet.',
  logTitle: n => `model-router: latest decisions (of ${n} kept on this computer)`,
  logOutcome: { applied: 'applied', suggested: 'suggested', kept: 'no change' },
  logFree: 'free',
  appModel: "the app's",
  status: (mode, now) =>
    `model-router · this conversation · mode ${mode} · model: ${now}\n` +
    '/modelo auto | sugerir | off   — mode (here only)\n' +
    '/modelo opus high              — pin model and effort here\n' +
    "/modelo libre                  — back to the app's model\n" +
    '/modelo idioma es|en|de|fr     — language of the mod' +
    '\n/modelo probar sonnet|haiku    — test the last task on a cheaper model' +
    '\n/modelo olvidar                — forget your learned decisions',
}

const de: Strings = {
  modelLabel: 'Modell',
  palette: { light: 'Hell', dark: 'Dunkel', cream: 'Creme hell', creamDark: 'Creme dunkel', sage: 'Salbeigrün', night: 'Nachtblau' },
  paletteOff: 'Farben der App',
  router: 'Router',
  title: 'Modell-Router · nur diese Unterhaltung',
  modeRow: 'Modus',
  pinRow: 'Fixieren',
  effortRow: 'Aufwand',
  langLabel: 'Sprache',
  mode: { off: "Modell der App", sugerir: 'Vorschlagen', auto: 'Auto' },
  pin: m => `${m} fixieren`,
  toast: {
    off: 'Router in dieser Unterhaltung aus: es gilt das Modell der App.',
    sugerir: 'Vorschlagen, in dieser Unterhaltung: nichts ändert sich ohne „Wechseln“.',
    auto: 'Auto in dieser Unterhaltung: wählt bei der ersten Nachricht, danach Vorschläge, außer wenn sich ein Wechsel nach unten lohnt oder ein Werkzeug immer wieder fehlschlägt.',
  },
  toastPin: (m, e, c) => `Diese Unterhaltung läuft jetzt auf ${m} · ${e}${c ? ` (${c})` : ''}.`,
  toastLang: 'Sprache: Deutsch',
  toastEffort: e => `Aufwand ${e}, mit dem Modell, das die App wählt.`,
  unavailable: (w, u) => `${w} ist für dein Konto nicht verfügbar: ich nehme ${u}.`,
  offWarn: 'Achtung: Ausschalten bringt das Modell der App zurück und verarbeitet den Kontext neu.',
  subagent: (d, m) => `Subagent „${d}“ → ${m}`,
  riskFloor: 'riskant: mindestens Opus',
  suggested: 'Vorschlag',
  switchCost: (k, usd) => `Wechsel verarbeitet ~${k} Kontext-Tokens neu (≈$${usd})`,
  payback: n => `holt sich in ~${n} ${n === 1 ? 'Anfrage' : 'Anfragen'} zurück`,
  runCheap: 'Befehle und Prüfungen',
  toolErrors: tool => `${tool} wiederholte nach einer Änderung denselben Fehler: eine Stufe höher`,
  runEdit: 'die Befehlsserie hat angefangen zu editieren: zurück zum vorherigen Modell',
  logStreaks: (n, m) => `Befehlsserien: ${n}, Median ${m} Anfragen`,
  coldFree: 'Cache abgelaufen: Wechseln kostet nichts extra',
  apply: 'Wechseln',
  keep: 'Beibehalten',
  cmdMode: m =>
    ({
      auto: 'model-router in dieser Unterhaltung auf Auto: wählt bei der ersten Nachricht, danach Vorschläge, außer wenn sich ein Wechsel nach unten lohnt oder ein Werkzeug immer wieder fehlschlägt.',
      sugerir: 'model-router in dieser Unterhaltung auf Vorschlagen: nichts ändert sich ohne „Wechseln“.',
      off: 'model-router in dieser Unterhaltung aus: es gilt das Modell der App.',
    })[m],
  cmdFreed: 'model-router: Modell in dieser Unterhaltung freigegeben; es gilt wieder das der App.',
  cmdPinned: (m, e, c) => `model-router: diese Unterhaltung läuft jetzt auf ${m} · ${e}${c ? ` (${c})` : ''}. /modelo libre zum Freigeben.`,
  cmdLang: 'model-router: Sprache auf Deutsch gestellt.',
  savingsRow: 'Kosten',
  savings: (u, o, p) => `diese Unterhaltung $${u} · immer Opus $${o}${p > 0 ? ` · du sparst ${p}%` : p < 0 ? ` · ${-p}% mehr` : ''}`,
  learned: n => `lernt aus ${n} ${n === 1 ? 'Entscheidung' : 'Entscheidungen'} von dir`,
  tested: n => `(${n} getestet)`,
  trialSpend: u => `Tests $${u}`,
  trialUsage: 'model-router: /modelo probar sonnet|haiku zeigt, was ein Test der letzten Aufgabe mit diesem Modell kosten würde; dann startet /modelo probar sonnet go ihn, und /modelo probar ok|no gibt dein Urteil.',
  trialNoTask: 'model-router: in dieser Unterhaltung gibt es keine klassifizierte Aufgabe zum Testen. Schalte den Router ein (Vorschlagen oder Auto) und erledige die Aufgabe zuerst.',
  trialNotCheaper: (t, f) => `model-router: ${t} ist nicht günstiger als das Modell, das die Aufgabe erledigt hat (${f}). Getestet wird nur nach unten.`,
  trialExcluded: 'model-router: diese Aufgabe wird nicht getestet: sie ist riskant oder wirkt außerhalb des Repositorys (Deployments, E-Mails, Datenbanken), und sie dreimal zu wiederholen ist nicht sicher.',
  trialEstimate: (m, lo, hi, p, t) =>
    `model-router: ein Test mit ${m} startet 3 Subagenten mit ${m}, jeden in seinem eigenen Worktree, mit deiner ursprünglichen Nachricht; dann vergleicht das Modell der Unterhaltung sie anhand einer Checkliste, und du entscheidest.\n` +
    `Geschätzte Kosten: $${lo}–$${hi} (3 Versuche + Vergleich), getrennt von den Kosten.${p === 1 ? ' Lohnt sich ab der ersten Wiederholung.' : p > 1 ? ` Lohnt sich, wenn sich diese Aufgabe etwa ${p}-mal wiederholt.` : ''}\n` +
    `Zum Starten: /modelo probar ${t} go`,
  trialStarted: m => `model-router: Test mit ${m} läuft. Danach entscheide mit /modelo probar ok oder /modelo probar no.`,
  trialRunning: 'model-router: es läuft schon ein Test. Entscheide mit /modelo probar ok oder /modelo probar no.',
  trialNone: 'model-router: es läuft kein Test.',
  trialSaved: m => `model-router: als Entscheidung „getestet 3/3“ mit ${m} gespeichert. Der Klassifizierer nutzt sie als Hinweis für ähnliche Aufgaben; sie verfällt, wenn sich die Modellversion ändert. /modelo olvidar löscht sie.`,
  trialDropped: 'model-router: Test verworfen; nichts wird gespeichert.',
  forget: 'Vergessen',
  forgotten: 'model-router: deine Entscheidungen und das Protokoll sind vergessen; der Router folgt wieder nur dem Leitfaden.',
  logEmpty: 'model-router: noch keine Entscheidungen protokolliert.',
  logTitle: n => `model-router: letzte Entscheidungen (von ${n} auf diesem Rechner)`,
  logOutcome: { applied: 'angewendet', suggested: 'vorgeschlagen', kept: 'unverändert' },
  logFree: 'kostenlos',
  appModel: 'das der App',
  status: (mode, now) =>
    `model-router · diese Unterhaltung · Modus ${mode} · Modell: ${now}\n` +
    '/modelo auto | sugerir | off   — Modus (nur hier)\n' +
    '/modelo opus high              — Modell und Aufwand hier fixieren\n' +
    '/modelo libre                  — zurück zum Modell der App\n' +
    '/modelo idioma es|en|de|fr     — Sprache der Mod' +
    '\n/modelo probar sonnet|haiku    — testet die letzte Aufgabe mit einem günstigeren Modell' +
    '\n/modelo olvidar                — vergisst deine gelernten Entscheidungen',
}

const fr: Strings = {
  modelLabel: 'Modèle',
  palette: { light: 'Clair', dark: 'Sombre', cream: 'Crème clair', creamDark: 'Crème foncé', sage: 'Vert sauge', night: 'Bleu nuit' },
  paletteOff: 'Couleurs de l’app',
  router: 'Routeur',
  title: 'Routeur de modèle · cette conversation',
  modeRow: 'Mode',
  pinRow: 'Fixer',
  effortRow: 'Effort',
  langLabel: 'Langue',
  mode: { off: "Modèle de l’app", sugerir: 'Suggérer', auto: 'Auto' },
  pin: m => `Fixer ${m}`,
  toast: {
    off: "Routeur désactivé dans cette conversation : le modèle de l'app est utilisé.",
    sugerir: 'Suggérer, dans cette conversation : rien ne change sans « Changer ».',
    auto: 'Auto dans cette conversation : choisit au premier message, puis suggère, sauf quand descendre est rentable ou qu’un outil échoue encore et encore.',
  },
  toastPin: (m, e, c) => `Cette conversation passe sur ${m} · ${e}${c ? ` (${c})` : ''}.`,
  toastLang: 'Langue : français',
  toastEffort: e => `Effort ${e}, avec le modèle choisi par l’app.`,
  unavailable: (w, u) => `${w} n’est pas disponible pour ton compte : j’utilise ${u}.`,
  offWarn: "Attention : désactiver rétablit le modèle de l'app et retraite le contexte.",
  subagent: (d, m) => `Sous-agent « ${d} » → ${m}`,
  riskFloor: 'risqué : au moins Opus',
  suggested: 'Suggéré',
  switchCost: (k, usd) => `changer retraite ~${k} tokens de contexte (≈$${usd})`,
  payback: n => `rentabilisé en ~${n} ${n === 1 ? 'requête' : 'requêtes'}`,
  runCheap: 'commandes et vérifications',
  toolErrors: tool => `${tool} a répété la même erreur après une modification : un niveau au-dessus`,
  runEdit: 'la série de commandes a commencé à modifier : retour au modèle précédent',
  logStreaks: (n, m) => `séries de commandes : ${n}, médiane ${m} requêtes`,
  coldFree: 'le cache a expiré : changer ne coûte rien de plus',
  apply: 'Changer',
  keep: 'Garder',
  cmdMode: m =>
    ({
      auto: 'model-router en auto dans cette conversation : choisit au premier message, puis suggère, sauf quand descendre est rentable ou qu’un outil échoue encore et encore.',
      sugerir: 'model-router en suggestion dans cette conversation : rien ne change sans « Changer ».',
      off: "model-router désactivé dans cette conversation : le modèle de l'app est utilisé.",
    })[m],
  cmdFreed: "model-router : modèle libéré dans cette conversation ; celui de l'app reprend.",
  cmdPinned: (m, e, c) => `model-router : cette conversation passe sur ${m} · ${e}${c ? ` (${c})` : ''}. /modelo libre pour libérer.`,
  cmdLang: 'model-router : langue réglée sur le français.',
  savingsRow: 'Coût',
  savings: (u, o, p) => `cette conversation $${u} · toujours Opus $${o}${p > 0 ? ` · tu économises ${p}%` : p < 0 ? ` · ${-p}% de plus` : ''}`,
  learned: n => `apprend de ${n} décision${n === 1 ? '' : 's'} de ta part`,
  tested: n => `(${n} testée${n === 1 ? '' : 's'})`,
  trialSpend: u => `tests $${u}`,
  trialUsage: 'model-router : /modelo probar sonnet|haiku montre ce que coûterait tester la dernière tâche avec ce modèle ; puis /modelo probar sonnet go la lance, et /modelo probar ok|no donne ton verdict.',
  trialNoTask: 'model-router : il n’y a pas de tâche classée à tester dans cette conversation. Active le routeur (Suggérer ou Auto) et fais d’abord la tâche.',
  trialNotCheaper: (t, f) => `model-router : ${t} n’est pas moins cher que le modèle qui a fait la tâche (${f}). On ne teste que vers le bas.`,
  trialExcluded: 'model-router : cette tâche n’est pas testée : elle est risquée ou agit hors du dépôt (déploiements, e-mails, bases de données), et la répéter 3 fois n’est pas sûr.',
  trialEstimate: (m, lo, hi, p, t) =>
    `model-router : tester ${m} lance 3 sous-agents sur ${m}, chacun dans son worktree, avec ton message d’origine ; puis le modèle de la conversation les compare à une liste de vérifications et tu décides.\n` +
    `Coût estimé : $${lo}–$${hi} (3 essais + la comparaison), à part du coût.${p === 1 ? ' Rentable dès la première répétition.' : p > 1 ? ` Rentable si cette tâche revient environ ${p} fois.` : ''}\n` +
    `Pour la lancer : /modelo probar ${t} go`,
  trialStarted: m => `model-router : test avec ${m} en cours. À la fin, décide avec /modelo probar ok ou /modelo probar no.`,
  trialRunning: 'model-router : un test est déjà en cours. Décide avec /modelo probar ok ou /modelo probar no.',
  trialNone: 'model-router : aucun test en cours.',
  trialSaved: m => `model-router : enregistré comme décision « testé 3/3 » avec ${m}. Le classifieur s’en sert comme indice pour les tâches semblables ; elle expire si la version du modèle change. /modelo olvidar l’efface.`,
  trialDropped: 'model-router : test abandonné ; rien n’est enregistré.',
  forget: 'Oublier',
  forgotten: 'model-router : tes décisions et le journal sont oubliés ; le routeur suit de nouveau le guide seul.',
  logEmpty: 'model-router : aucune décision enregistrée pour l’instant.',
  logTitle: n => `model-router : dernières décisions (sur ${n} gardées sur cet ordinateur)`,
  logOutcome: { applied: 'appliqué', suggested: 'suggéré', kept: 'inchangé' },
  logFree: 'gratuit',
  appModel: "celui de l'app",
  status: (mode, now) =>
    `model-router · cette conversation · mode ${mode} · modèle : ${now}\n` +
    '/modelo auto | sugerir | off   — mode (ici seulement)\n' +
    '/modelo opus high              — fixer modèle et effort ici\n' +
    "/modelo libre                  — revenir au modèle de l'app\n" +
    '/modelo idioma es|en|de|fr     — langue du mod' +
    '\n/modelo probar sonnet|haiku    — teste la dernière tâche avec un modèle moins cher' +
    '\n/modelo olvidar                — oublie tes décisions apprises',
}

export const STRINGS: Record<Lang, Strings> = { es, en, de, fr }

/** Traduce el ajuste `language` de Claude Code («spanish», «Deutsch», «fr»…) a un idioma de la mod. */
export const langFromSetting = (v: unknown): Lang | null => {
  if (typeof v !== 'string') return null
  const s = v.trim().toLowerCase()
  if (/^(es|spa|spanish|español|espanol|castellano)/.test(s)) return 'es'
  if (/^(de|ger|german|deutsch)/.test(s)) return 'de'
  if (/^(fr|fre|french|français|francais)/.test(s)) return 'fr'
  if (/^(en|eng|english|inglés|ingles)/.test(s)) return 'en'
  return null
}
