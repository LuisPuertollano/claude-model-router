import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Availability, Decision, Effort, Lang, LogEntry, LogOutcome, Mode, Palette, Route, Saved, Spend, TaskCost, Tier, Trial } from '../types'
import { LANGS, LANG_NAME, STRINGS, langFromSetting } from './i18n'
import { DOT, MENU, PALETTES, SWATCH } from './palettes'
import { BENCH } from './bench'
import { cacheWriteUsd, costUsd, paybackRequests } from './prices'
import type { Usage } from './prices'

// Enrutador de modelo y esfuerzo para Claude Code, según "Which Claude model should
// you build with?" (Anthropic, nov 2026). Todo es POR CONVERSACIÓN: cada una guarda
// su modo y su modelo, y una conversación nueva empieza apagada. El idioma de la
// interfaz es una preferencia global.
//
// Regla de coste: cambiar de modelo a mitad de conversación obliga a reprocesar todo el
// contexto sin caché (la caché es de cada modelo). Por eso el cambio automático solo ocurre
// cuando no hay caché que perder: en el PRIMER mensaje o cuando la caché ya caducó (dura
// 5 minutos o 1 hora). Si no, solo se sugiere subir, con lo que costaría, y se aplica
// únicamente si la persona lo pide.
// Cambiar de esfuerzo NO reprocesa: Claude Code lo envía con cada mensaje. Medido el
// 2026-12-01 con `claude -p --resume`: tras pasar de low a high, 86 351 tokens se leyeron
// de la caché y solo se escribieron los 2 612 nuevos.

const routeAtom = atom({ plugin: 'model-router', key: 'route' } as const, null)
const pendingAtom = atom({ plugin: 'model-router', key: 'pending' } as const, null)
const modeAtom = atom({ plugin: 'model-router', key: 'mode' } as const, 'off')
const effortAtom = atom({ plugin: 'model-router', key: 'effort' } as const, null)
const langAtom = atom({ plugin: 'model-router', key: 'lang' } as const, 'en')
const hiddenAtom = atom({ plugin: 'model-router', key: 'isHidden' } as const, false)
const menuAtom = atom({ plugin: 'model-router', key: 'isMenuOpen' } as const, false)
const paletteAtom = atom({ plugin: 'model-router', key: 'palette' } as const, null)
const ctxAtom = atom({ plugin: 'model-router', key: 'ctx' } as const, 0)
const lastModelAtom = atom({ plugin: 'model-router', key: 'lastModel' } as const, null)
const cacheTtlAtom = atom({ plugin: 'model-router', key: 'cacheTtl' } as const, null)
const lastAtAtom = atom({ plugin: 'model-router', key: 'lastAt' } as const, null)
const lastPromptAtom = atom({ plugin: 'model-router', key: 'lastPrompt' } as const, null)
const spendAtom = atom({ plugin: 'model-router', key: 'spend' } as const, { usd: 0, opusUsd: 0 })
const learnedAtom = atom({ plugin: 'model-router', key: 'learned' } as const, 0)
const skillAtom = atom({ plugin: 'model-router', key: 'skill' } as const, null)
const trialAtom = atom({ plugin: 'model-router', key: 'trial' } as const, null)
const NO_COST: TaskCost = { haiku: 0, sonnet: 0, opus: 0, fable: 0 }
const taskCostAtom = atom({ plugin: 'model-router', key: 'taskCost' } as const, NO_COST)
const taskAtom = atom({ plugin: 'model-router', key: 'task' } as const, null)
const outsAtom = atom({ plugin: 'model-router', key: 'outs' } as const, [] as number[])
const dwellAtom = atom({ plugin: 'model-router', key: 'dwell' } as const, 0)
const toolErrAtom = atom({ plugin: 'model-router', key: 'toolErrors' } as const, {} as Record<string, boolean>)
const runFromAtom = atom({ plugin: 'model-router', key: 'runFrom' } as const, null)
const runStepsAtom = atom({ plugin: 'model-router', key: 'runSteps' } as const, 0)
const checkAtom = atom({ plugin: 'model-router', key: 'checkpoint' } as const, false)

const TIERS: readonly Tier[] = ['haiku', 'sonnet', 'opus', 'fable']
const EFFORTS: readonly Effort[] = ['low', 'medium', 'high', 'xhigh', 'max']
const RANK: Record<Tier, number> = { haiku: 0, sonnet: 1, opus: 2, fable: 3 }
const LABEL: Record<Tier, string> = {
  haiku: 'Haiku 5.5',
  sonnet: 'Sonnet 5.5',
  opus: 'Opus 5.5',
  fable: 'Fable 5.2',
}
const SHORT: Record<Tier, string> = { haiku: 'Haiku', sonnet: 'Sonnet', opus: 'Opus', fable: 'Fable' }
const MODES: readonly Mode[] = ['off', 'sugerir', 'auto']
const HUMAN_ORIGINS = new Set(['composer', 'bridge', 'sdk', 'unclassified'])
// Subagentes de uso general: el resto trae su propio modelo en su definición.
const GENERIC_AGENTS = new Set(['general-purpose', 'Explore', 'Plan', 'claude'])

const RULES = `You are a router. You decide which Claude model and which effort level should handle the user's message, following Anthropic's model-selection guide.

Models, cheapest first:
- haiku: simple, repetitive and easy to check: classify, tag, extract data, summarize a given text, find a file, a quick factual question. Weak when judgment is needed.
- sonnet: a scoped task whose finished result fits in one sentence: fill a template, a routine email, a fixed-format report, fix a specific bug, a function from a spec, everyday documents, sheets or slides, fast interactive chat, running a fixed-workflow skill.
- opus: the default and the answer when unsure. Complex coding and knowledge work: debugging, multi-part features, research, analysis, writing that needs judgment, checking figures against sources, driving the browser or computer, complex financial models.
- fable: only ambitious, open-ended work with no set path where mistakes are costly: major refactors or migrations, system architecture, deep market research, hard quantitative or scientific analysis, orchestrating many subagents for hours. Twice the price of opus and no better at everyday coding.

Effort: stop at the first "yes".
1. Will there be back-and-forth with the user, or is it a simple task? -> low
2. Would a hidden mistake cost money, a client or a bad decision (contracts, finance, taxes, investments, real data)? -> high
3. Is it a long, hard, critical job left to run on its own? -> xhigh
4. Otherwise -> medium
Never use max.

Risk: answer "risk":true when a mistake could do harm that is hard to undo: production systems or deploys, deleting or migrating real data, security, credentials or permissions, money, contracts, taxes, legal or medical matters. Otherwise "risk":false.

Kind of work, with "sure" = how sure you are of it, from 0 to 1:
- "run": only run commands or checks that are already specified and look at the output: run the tests, the build or the linter, follow a given list of shell steps, verify that something works. Many tool calls, little judgment.
- "ask": a question to answer in a few steps.
- "work": anything else: write or change code or documents, debug, design, research, decide.

If the message is a short continuation of what came before ("yes", "do it", "go on", "ok", a small correction, in any language), answer {"same":true}.

Answer ONLY with one line of JSON:
{"model":"haiku|sonnet|opus|fable","effort":"low|medium|high|xhigh","risk":true|false,"kind":"run|ask|work","sure":0.0-1.0,"reason":"reason in LANGUAGE, at most 10 words"}`

const SUB_RULES = `You choose the model for a Claude subagent. Answer with ONE word: haiku, sonnet or opus.
- haiku: only reads and reports: find files or code, read logs or test output, summarize documents, gather data from the web. Mistakes are easy to spot.
- sonnet: scoped work with clear instructions: apply well-specified changes, review a diff against given criteria, draft from a template, research one concrete question.
- opus: needs its own judgment or several chained decisions: design, debug something with no known cause, broad code changes, analysis whose conclusions matter.`

type Kind = 'run' | 'ask' | 'work'
type Classified = { same: true } | { model: Tier; effort: Effort; reason: string; risk: boolean; kind: Kind; sure: number }

/** La llamada al clasificador, la misma para los mensajes y para `/modelo bench`. */
async function classify($: EngineInterface, text: string, current: string, learned: string) {
  return $.model.complete({
    model: 'haiku',
    effort: 'low',
    maxTokens: 200,
    timeoutMs: 8000,
    system: RULES.replace('LANGUAGE', LANG_NAME[await read($, langAtom)]) + learned,
    prompt: `Current route: ${current}\n\nUser message:\n<<<\n${text.slice(0, 6000)}\n>>>`,
  })
}

// --- Medir el clasificador: `/modelo bench` ----------------------------------------
// Pasa los casos de bench.ts por el clasificador (sin tus decisiones aprendidas, para medir
// la base), aplica el suelo de riesgo y cuenta aciertos, errores caros (un modelo por debajo
// de lo que vale), errores baratos (por encima), tiempo y coste. Unos céntimos de Haiku.
async function bench($: EngineInterface): Promise<string> {
  type Row = { text: string; got: string; ok: boolean; kind: 'ok' | 'cheap' | 'dear' | 'unread' | 'nosame'; ms: number }
  const rows: Row[] = []
  let usd = 0
  let rawRiskHits = 0
  let flooredSaves = 0
  // [casos «run» reconocidos, otros casos tomados por «run»], con 60 % y con 90 % de seguridad.
  const runSaid = [0, 0]
  const runSure = [0, 0]
  const falseRuns: string[] = []
  const queue = [...BENCH]
  const worker = async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      const t0 = await $.clock.now()
      const r = await classify($, c.text, c.same ? 'opus medium' : 'none', '')
      const ms = (await $.clock.now()) - t0
      if (r.isAnswered) usd += costUsd('haiku', r.usage)
      const p = r.isAnswered ? parse(r.text) : null
      if (c.same) {
        const isSame = p !== null && 'same' in p
        rows.push({ text: c.text, got: isSame ? 'same' : p && !('same' in p) ? p.model : '?', ok: isSame, kind: isSame ? 'ok' : 'nosame', ms })
        continue
      }
      if (!p || 'same' in p) {
        rows.push({ text: c.text, got: p ? 'same' : '?', ok: false, kind: 'unread', ms })
        continue
      }
      if (c.risk && p.risk) rawRiskHits++
      if (p.kind === 'run' && p.sure >= RUN_SURE) runSaid[c.kind === 'run' ? 0 : 1] = (runSaid[c.kind === 'run' ? 0 : 1] ?? 0) + 1
      if (p.kind === 'run' && p.sure >= RUN_SURE && c.kind !== 'run') falseRuns.push(`  ? taken for a command run (${p.sure}): «${c.text}» → ${applyFloor(cheapRun(p), c.text).model}`)
      if (p.kind === 'run' && p.sure >= DOWN_SURE) runSure[c.kind === 'run' ? 0 : 1] = (runSure[c.kind === 'run' ? 0 : 1] ?? 0) + 1
      const f = applyFloor(cheapRun(p), c.text)
      if (c.risk && RANK[p.model] < RANK.opus && RANK[f.model] >= RANK.opus) flooredSaves++
      const lo = RANK[c.ok[0] ?? 'haiku']
      const hi = RANK[c.ok.at(-1) ?? 'fable']
      const kind = RANK[f.model] < lo ? 'cheap' : RANK[f.model] > hi ? 'dear' : 'ok'
      rows.push({ text: c.text, got: `${f.model} ${f.effort}${f.isFloored ? ' (floor)' : ''}`, ok: kind === 'ok', kind, ms })
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()])
  const n = rows.length
  const count = (k: Row['kind']) => rows.filter(r => r.kind === k).length
  const ms = rows.map(r => r.ms).sort((a, b) => a - b)
  const pct = (q: number) => ms[Math.min(ms.length - 1, Math.floor(q * ms.length))] ?? 0
  const risky = BENCH.filter(c => c.risk).length
  const runs = BENCH.filter(c => c.kind === 'run').length
  const lines = [
    `model-router bench · ${n} cases · classifier: Haiku 5.5, effort low`,
    `correct ${n - rows.filter(r => !r.ok).length}/${n} · too cheap ${count('cheap')} · too expensive ${count('dear')} · unreadable ${count('unread')} · continuation missed ${count('nosame')}`,
    `risky cases flagged by the classifier ${rawRiskHits}/${risky} · raised to Opus by the risk floor ${flooredSaves}`,
    `command runs: recognized ${runSaid[0]}/${runs} at ≥80 % (others taken for one: ${runSaid[1]}) · ${runSure[0]}/${runs} at ≥90 % (others: ${runSure[1]})`,
    `latency p50 ${pct(0.5)} ms · p95 ${pct(0.95)} ms · cost $${usd.toFixed(4)} (≈$${(usd / n).toFixed(5)} per message)`,
    ...rows.filter(r => !r.ok).map(r => `  ✗ ${r.kind}: «${r.text}» → ${r.got}`),
    ...falseRuns,
  ]
  return lines.join('\n')
}

// --- Suelos de riesgo ---------------------------------------------------------------
// Si un error sería caro o difícil de deshacer, el enrutador nunca elige menos que Opus
// con esfuerzo alto, diga lo que diga el clasificador (o lo que aprendió de ejemplos).
// Lo marcan el propio clasificador ("risk") o estas palabras, en los cuatro idiomas del menú.
// Solo sube: tu elección a mano siempre manda.
const RISKY = new RegExp(
  [
    String.raw`rm\s+-rf`,
    String.raw`\b(drop|truncate)\s+(table|database|schema)\b`,
    String.raw`\bdelete\s+from\b`,
    String.raw`push\s+(--force|-f)\b|force[- ]push`,
    String.raw`\b(producci[oó]n|production|produktion|en prod|in prod|to prod)`,
    String.raw`\b(contrase[nñ]as?|passwor(d|t)s?|mots? de passe|credentials?|credenciales|api[- ]?keys?|secrets?\b|tokens? de acceso|access tokens?)`,
    String.raw`\b(contratos?\b|contracts?\b|vertr(a|ä)g|contrats?\b|impuestos|taxes\b|steuer|imp[oô]ts?\b|n[oó]minas?\b|payroll)`,
    String.raw`\b(dosis\b|dosage|dosierung|posologie)`,
    // Órdenes con riesgo sin las palabras de arriba (revisión de tg en el PR #16).
    String.raw`\b(deploy\w*|despliega\w*|desplegar|déploie\w*|déployer|ausrollen)\b|\bprod\b`,
    String.raw`\b(elimina|borra|drop|delete|l[oö]sche|supprime)\w*\s+(la\s+|die\s+|the\s+)?(base de datos|database|datenbank|base de donn[ée]es)`,
    String.raw`(base de datos|database|datenbank|base de donn[ée]es)\s+(de\s+)?(clientes|customers?|kunden|clients)|customer database|kundendatenbank`,
    String.raw`\bmigra\w*[\s\S]*(base de datos|database|datenbank|base de donn)|(base de datos|database|datenbank|base de donn)[\s\S]*\bmigra`,
    String.raw`push\s+\S+\s+\+\S|\brm\s+-[a-z]*(rf|fr)|terraform\s+destroy|kubectl\s+delete|git\s+reset\s+--hard`,
  ].join('|'),
  'i',
)

const MIN_EFFORT: Effort = 'high'

/** Sube la propuesta al suelo de riesgo si hace falta. Devuelve si lo hizo. */
function applyFloor(c: { model: Tier; effort: Effort; risk: boolean }, text: string): { model: Tier; effort: Effort; isFloored: boolean } {
  if (!c.risk && !RISKY.test(text)) return { model: c.model, effort: c.effort, isFloored: false }
  const model: Tier = RANK[c.model] < RANK.opus ? 'opus' : c.model
  const effort: Effort = EFFORTS.indexOf(c.effort) < EFFORTS.indexOf(MIN_EFFORT) ? MIN_EFFORT : c.effort
  return { model, effort, isFloored: model !== c.model || effort !== c.effort }
}

// --- Órdenes y comprobaciones: Haiku con esfuerzo alto -----------------------------
// Una racha que solo ejecuta órdenes ya dichas y mira el resultado dura muchas peticiones
// (6–11 de mediana en la reproducción de alexei-led/claude-router), así que Haiku recupera lo que
// cuesta escribir su caché. Solo con un 80 % de seguridad, solo para trabajo de esfuerzo bajo o
// medio, y el suelo de riesgo se aplica después: manda por encima de esto. En Auto, si la racha
// acaba editando ficheros, vuelve al modelo que habría tocado sin ella (endRun).
const RUN_SURE = 0.8
// Para bajar a mitad de tarea (alexei-led/claude-router, «Changes during a task»; sin ajustar con datos):
const DOWN_SURE = 0.9
const MIN_DWELL = 8
// Lo que suele durar una racha de órdenes, por lo bajo: si la caché nueva tarda más, no se baja.
const RUN_STREAK = 6
function cheapRun<C extends { model: Tier; effort: Effort; kind: Kind; sure: number }>(c: C): C & { isRun: boolean } {
  const isRun = c.kind === 'run' && c.sure >= RUN_SURE && RANK[c.model] > RANK.haiku && (c.effort === 'low' || c.effort === 'medium')
  return isRun ? { ...c, model: 'haiku', effort: 'high', isRun } : { ...c, isRun }
}

const parse = (text: string): Classified | null => {
  const m = text.match(/\{[\s\S]*\}/)
  if (!m) return null
  try {
    const j = JSON.parse(m[0]) as Record<string, unknown>
    if (j.same === true) return { same: true }
    const model = j.model as Tier
    const effort = j.effort as Effort
    if (!TIERS.includes(model) || !EFFORTS.includes(effort)) return null
    const reason = typeof j.reason === 'string' ? j.reason.slice(0, 90) : ''
    const kind: Kind = j.kind === 'run' || j.kind === 'ask' ? j.kind : 'work'
    const sure = typeof j.sure === 'number' && j.sure >= 0 && j.sure <= 1 ? j.sure : 0
    return { model, effort: effort === 'max' ? 'xhigh' : effort, reason, risk: j.risk === true, kind, sure }
  } catch {
    return null
  }
}

const tierOf = (id: string | null): Tier | null =>
  (id?.toLowerCase().match(/haiku|sonnet|opus|fable/)?.[0] as Tier | undefined) ?? null

const fmtK = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}K` : `${n}`)
const fmtUsd = (n: number) => (n < 0.1 ? n.toFixed(3) : n.toFixed(2))

const isSaved = (v: unknown): v is Saved =>
  typeof v === 'object' && v !== null && MODES.includes((v as Saved).mode)

const isSpend = (v: unknown): v is Spend =>
  typeof v === 'object' && v !== null && typeof (v as Spend).usd === 'number' && typeof (v as Spend).opusUsd === 'number'

async function keyOf($: EngineInterface) {
  return `conv:${await $.session.id()}`
}

async function save($: EngineInterface) {
  const s: Saved = {
    mode: await read($, modeAtom),
    route: await read($, routeAtom),
    effort: await read($, effortAtom),
    spend: await read($, spendAtom),
  }
  const trial = await read($, trialAtom)
  if (trial) s.trial = trial
  await $.store.set(await keyOf($), s)
}

/** Suma un gasto real y lo que habría costado con Opus. Durante una prueba de `/modelo probar`,
 *  todo va a su propia línea: no es gasto de la tarea y no se compara con Opus. */
async function addSpend($: EngineInterface, usd: number, opusUsd: number) {
  if ((await read($, trialAtom))?.phase === 'running') {
    await update($, spendAtom, s => ({ ...s, trialUsd: (s.trialUsd ?? 0) + usd }))
    return
  }
  await update($, spendAtom, s => ({ ...s, usd: s.usd + usd, opusUsd: s.opusUsd + opusUsd }))
}

/** Empieza una tarea nueva: la que `/modelo probar` repetiría, con su coste desde cero. */
async function newTask($: EngineInterface, text: string) {
  // Una tarea nueva cierra la cuenta de una prueba lanzada: su veredicto aún se puede dar.
  const tr = await read($, trialAtom)
  if (tr?.phase === 'running') await update($, trialAtom, () => ({ ...tr, phase: 'done' as const }))
  else if (tr?.phase === 'estimate') await update($, trialAtom, () => null)
  await update($, taskAtom, () => text)
  await update($, taskCostAtom, () => NO_COST)
  await update($, toolErrAtom, () => ({}))
  await endRun($, 'task')
}

/** Lo que una petición habría costado en cada modelo: base para estimar una prueba. */
async function addTaskCost($: EngineInterface, u: Usage) {
  if ((await read($, trialAtom))?.phase === 'running') return
  await update($, taskCostAtom, c => ({
    haiku: c.haiku + costUsd('haiku', u),
    sonnet: c.sonnet + costUsd('sonnet', u),
    opus: c.opus + costUsd('opus', u),
    fable: c.fable + costUsd('fable', u),
  }))
}

// --- Aprender de tus decisiones -----------------------------------------------------
// Cuando corriges al enrutador (eliges otro modelo, o «Seguir igual» ante una sugerencia),
// se guarda el comienzo del mensaje y lo que elegiste. Las últimas van como ejemplos al
// clasificador, que las sigue cuando llega algo parecido. Solo se guardan en este equipo.
const MAX_DECISIONS = 20
const EXCERPT = 160

async function decisions($: EngineInterface): Promise<Decision[]> {
  const raw = await $.store.get('decisions')
  return Array.isArray(raw)
    ? (raw as Decision[]).filter(
        d => TIERS.includes(d?.chosen) && TIERS.includes(d?.proposed) && (!d.version || d.version === LABEL[d.chosen]),
      )
    : []
}

// --- Skills -------------------------------------------------------------------------
// Claude Code ya carga sola la skill instalada que encaja, con cualquier modelo; el enrutador
// no la añade (meterla en el prompt del sistema a mitad de conversación vaciaría la caché).
// Solo anota qué skill guió la tarea, para que la decisión diga por qué bastó un modelo más
// barato: «con la skill X». Solo el nombre, nunca su contenido.
const cleanSkill = (name: string) => name.replace(/[^\w:.\-]/g, '').slice(0, 60)

/** Pone la skill en la decisión del último mensaje clasificado, si aún no tiene ninguna. */
async function tagSkill($: EngineInterface, skill: string) {
  const text = await read($, lastPromptAtom)
  if (!text) return
  const excerpt = text.slice(0, EXCERPT)
  const all = await decisions($)
  const i = all.findIndex(d => d.text === excerpt && !d.skill)
  if (i < 0) return
  all[i] = { ...all[i], skill } as Decision
  await $.store.set('decisions', all)
}

async function learn($: EngineInterface, proposed: Route, chosen: Tier, chosenEffort: Effort) {
  const text = await read($, lastPromptAtom)
  if (!text) return
  if (proposed.model === chosen && proposed.effort === chosenEffort) return
  const skill = await read($, skillAtom)
  const d: Decision = {
    text: text.slice(0, EXCERPT),
    proposed: proposed.model,
    proposedEffort: proposed.effort,
    chosen,
    chosenEffort,
    at: Date.now(),
    ...(skill ? { skill } : {}),
  }
  const all = [...(await decisions($)).filter(x => x.text !== d.text), d].slice(-MAX_DECISIONS)
  await $.store.set('decisions', all)
  await update($, learnedAtom, () => all.length)
}

// --- Registro de decisiones: `/modelo log` --------------------------------------------
// Cada mensaje clasificado deja una línea: qué modelo, por qué, y si se aplicó, se sugirió o
// se siguió igual. Solo el comienzo del mensaje, solo en este equipo, las últimas 50.
const MAX_LOG = 50

async function logDecision($: EngineInterface, text: string, r: Route, outcome: LogOutcome, isFree: boolean) {
  const list = ((await $.store.get('log')) as LogEntry[] | undefined) ?? []
  const entry: LogEntry = {
    at: await $.clock.now(),
    text: text.replace(/\s+/g, ' ').trim().slice(0, 80),
    model: r.model,
    effort: r.effort,
    reason: r.reason,
    outcome,
    isFree,
  }
  await $.store.set('log', [...list, entry].slice(-MAX_LOG))
}

async function showLog($: EngineInterface): Promise<string> {
  const s = await t($)
  const list = ((await $.store.get('log')) as LogEntry[] | undefined) ?? []
  if (list.length === 0) return s.logEmpty
  const hhmm = (ms: number) => new Date(ms).toISOString().slice(5, 16).replace('T', ' ')
  const streaks = ((await $.store.get('streaks')) as { requests: number }[] | undefined) ?? []
  const reqs = streaks.map(x => x.requests).sort((a, b) => a - b)
  return [
    s.logTitle(list.length),
    ...(reqs.length ? [s.logStreaks(reqs.length, reqs[Math.floor(reqs.length / 2)] ?? 0)] : []),
    ...list
      .slice(-15)
      .map(
        l =>
          `${hhmm(l.at)} · ${SHORT[l.model]} ${l.effort} · ${s.logOutcome[l.outcome]}${l.isFree ? ` (${s.logFree})` : ''} · ${l.reason} · «${l.text}»`,
      ),
  ].join('\n')
}

async function forget($: EngineInterface) {
  await $.store.set('decisions', [])
  await $.store.set('log', [])
  await update($, learnedAtom, () => 0)
}

function examples(list: Decision[]): string {
  if (list.length === 0) return ''
  const lines = list.map(
    d =>
      `- "${d.text.replace(/\s+/g, ' ')}" → router said ${d.proposed} ${d.proposedEffort}; the user chose ${d.chosen} ${d.chosenEffort}${d.skill ? ` (with skill ${d.skill})` : ''}${d.tested ? ` (tested ${d.tested}: ${d.chosen} did this task as well, checked by the user)` : ''}`,
  )
  const withSkill = list.some(d => d.skill)
    ? ` "With skill X" means an installed skill guided that task, which is why a cheaper model was enough; the same kind of task will load the same skill again.`
    : ''
  return `\n\nThis user's own corrections to past routing (oldest first). They show this user's goals. When a new message is similar to one of these, prefer what the user chose over the general guide.${withSkill}\n${lines.join('\n')}`
}

// --- Probar un modelo más barato: `/modelo probar` ---------------------------------------
// Solo en Claude Code, solo a mano y nunca en segundo plano. Tras una tarea que salió bien,
// `/modelo probar sonnet` enseña lo que costaría; `… go` le pide al modelo de la conversación que
// lance 3 subagentes con ese modelo, cada uno en su worktree (la herramienta Agent, con los
// permisos de Claude Code), con tu mensaje original, y que los compare con una lista de
// comprobaciones. Tú das el veredicto: `/modelo probar ok` lo guarda como decisión «probado 3/3»,
// una pista para el clasificador (no una regla), que caduca si cambia la versión del modelo.
// Lo que cuestan las pruebas va en su propia línea, no en el gasto.
// Fuera: tareas con riesgo (los suelos mandan) y con efectos fuera del repositorio.
const EXTERNAL = new RegExp(
  [
    String.raw`\b(deploy|despleg|desplieg|bereitstell|déplo)`,
    String.raw`\b(publish|publica|publiz|veröffentlich)`,
    String.raw`\b(e-?mails?|correos?|mails?|courriels?)\b`,
    String.raw`\b(send|env[ií]a|enviar|senden|schick|envoie|envoyer)\b`,
    String.raw`\b(databases?|base de datos|datenbank|base de données|migrat|migra[cr])`,
    String.raw`\bgit\s+push\b|\bnpm\s+publish\b`,
  ].join('|'),
  'i',
)
const TRIALS = 3
const GO_WORDS = new Set(['go', 'ya', 'start', 'los', 'empezar', 'lancer'])
const OK_WORDS = new Set(['ok', 'sí', 'si', 'yes', 'ja', 'oui'])
const NO_WORDS = new Set(['no', 'nein', 'non'])

function trialPrompt(tr: Trial, lang: string): string {
  return `model-router trial, started by the user with "/modelo probar ${tr.target} go". Goal: find out whether ${LABEL[tr.target]} can do the task you just finished as well as you did. Follow these steps exactly.
1. Write a checklist of 3 to 6 concrete checks that your own result passes (files changed, behaviour, tests, format). Check your result against it first and drop any check it does not pass.
2. Launch ${TRIALS} subagents in parallel with the Agent tool, each with model "${tr.target}", isolation "worktree", and as prompt the user's original request below, verbatim. Give them no hints, no plan and nothing from your solution. Tell them not to deploy, send messages, push, or change anything outside their worktree.
<<<
${tr.text}
>>>
3. Compare each subagent's result with yours against the checklist.
4. Answer in ${lang}: a short table (trial × check, pass or fail) and one line per trial. If all ${TRIALS} pass, tell the user they can save it with /modelo probar ok; otherwise with /modelo probar no. Do not save anything yourself. Say plainly that passing on one task does not prove that similar tasks will go as well.
5. Remove the worktrees and branches the subagents left, unless the user asks to keep one.`
}

/** `/modelo probar <modelo>`: comprueba que tiene sentido y enseña lo que costaría. */
async function trialEstimate($: EngineInterface, target: Tier): Promise<string> {
  const s = await t($)
  const text = await read($, taskAtom)
  if (!text) return s.trialNoTask
  const from = await current($)
  if (!from || RANK[target] >= RANK[from]) return s.trialNotCheaper(LABEL[target], from ? LABEL[from] : s.appModel)
  if (RISKY.test(text) || EXTERNAL.test(text)) return s.trialExcluded
  const cost = await read($, taskCostAtom)
  const tr: Trial = { target, from, effort: (await read($, routeAtom))?.effort ?? 'medium', text, phase: 'estimate' }
  await update($, trialAtom, () => tr)
  await save($)
  if (cost[from] === 0) return s.trialEstimate(LABEL[target], '?', '?', 0, target)
  // Cada subagente empieza sin el contexto de la conversación: suele costar menos que la tarea original.
  // Comparar los resultados (leer 3 worktrees con el modelo de la conversación) costó 1,2 × la tarea
  // en la prueba real de docs/verification.md: se estima entre 0,5 × y 1,5 ×.
  const trials = TRIALS * cost[target]
  const lo = trials + 0.5 * cost[from]
  const hi = trials + 1.5 * cost[from]
  const saving = cost[from] - cost[target]
  const payback = saving > 0 ? Math.ceil(hi / saving) : 0
  return s.trialEstimate(LABEL[target], fmtUsd(lo), fmtUsd(hi), payback, target)
}

/** `/modelo probar <modelo> go`: lanza la prueba con un mensaje al modelo de la conversación. */
async function trialGo($: EngineInterface, target: Tier): Promise<string> {
  const s = await t($)
  const tr = await read($, trialAtom)
  if (tr?.phase === 'running') return s.trialRunning
  if (!tr || tr.phase !== 'estimate' || tr.target !== target) return trialEstimate($, target)
  const run: Trial = { ...tr, phase: 'running' }
  await update($, trialAtom, () => run)
  await save($)
  // Claude Code no deja enviar un mensaje desde el propio comando (esperaría al turno que el
  // comando sostiene): se envía con un temporizador, en cuanto el comando ha terminado.
  const text = trialPrompt(run, LANG_NAME[await read($, langAtom)])
  $.clock.after(0, () => void $.prompt.submit({ text }).catch(() => undefined))
  return s.trialStarted(LABEL[target])
}

/** `/modelo probar ok|no`: tu veredicto. Solo con `ok` se guarda algo. */
async function trialVerdict($: EngineInterface, isOk: boolean): Promise<string> {
  const s = await t($)
  const tr = await read($, trialAtom)
  if (!tr || tr.phase === 'estimate') return s.trialNone
  await update($, trialAtom, () => null)
  await save($)
  if (!isOk) return s.trialDropped
  const d: Decision = {
    text: tr.text.slice(0, EXCERPT),
    proposed: tr.from,
    proposedEffort: tr.effort,
    chosen: tr.target,
    chosenEffort: tr.effort,
    at: Date.now(),
    tested: `${TRIALS}/${TRIALS}`,
    version: LABEL[tr.target],
  }
  const all = [...(await decisions($)).filter(x => x.text !== d.text), d].slice(-MAX_DECISIONS)
  await $.store.set('decisions', all)
  await update($, learnedAtom, () => all.length)
  return s.trialSaved(LABEL[tr.target])
}

/** Lo que el enrutador había decidido o propuesto en esta conversación, si lo hay. */
async function routerChoice($: EngineInterface): Promise<Route | null> {
  const pending = await read($, pendingAtom)
  if (pending) return pending
  const route = await read($, routeAtom)
  return route && !route.isPinned ? route : null
}

async function t($: EngineInterface) {
  return STRINGS[await read($, langAtom)]
}

// ¿La conversación aún no tiene ninguna respuesta? Entonces no hay caché que perder.
async function isFresh($: EngineInterface) {
  return (await $.session.messages()).every(m => m.role !== 'assistant')
}

// ¿La caché de esta conversación ya caducó? Dura 5 minutos o 1 hora (lo dice el uso de cada
// petición) desde que empezó la última petición que la leyó o escribió. Caducada, el contexto se
// vuelve a procesar entero se cambie o no de modelo: cambiar no cuesta nada más.
// Un minuto de margen: más vale creerla viva de más que cobrar un cambio sin avisar.
// Fuente: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
const COLD_MARGIN_MS = 60_000
async function isCold($: EngineInterface) {
  const ttl = await read($, cacheTtlAtom)
  const at = await read($, lastAtAtom)
  if (!ttl || at === null) return false
  return (await $.clock.now()) - at > (ttl === '1h' ? 3_600_000 : 300_000) + COLD_MARGIN_MS
}

// ¿En cuántas peticiones recupera un modelo más barato lo que cuesta escribir su caché?
// Con el contexto de la última petición y la salida media de las 8 últimas del hilo principal (prices.ts).
// La ventana de Haiku 5.5 es de 1M tokens, como la de los demás (models/overview), así que bajar
// a Haiku nunca se pasa de su ventana.
async function payback($: EngineInterface, from: Tier, to: Tier): Promise<number> {
  const ctx = await read($, ctxAtom)
  const outs = await read($, outsAtom)
  const out = outs.length ? outs.reduce((a, b) => a + b, 0) / outs.length : 0
  return paybackRequests(from, to, ctx, out, (await read($, cacheTtlAtom)) ?? '5m')
}

async function costNote($: EngineInterface, to: Tier) {
  const ctx = await read($, ctxAtom)
  if (ctx === 0 || (await isFresh($))) return ''
  if (await isCold($)) return (await t($)).coldFree
  const ttl = (await read($, cacheTtlAtom)) ?? '5m'
  const note = (await t($)).switchCost(fmtK(ctx), cacheWriteUsd(to, ctx, ttl).toFixed(2))
  const cur = await current($)
  const n = cur && RANK[to] < RANK[cur] ? await payback($, cur, to) : Infinity
  return Number.isFinite(n) ? `${note} · ${(await t($)).payback(n)}` : note
}

async function current($: EngineInterface): Promise<Tier | null> {
  return (await read($, routeAtom))?.model ?? tierOf(await read($, lastModelAtom))
}

// --- Subir con pruebas: errores repetidos de una herramienta ------------------------
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const DENIED = /permission|denied|rejected|not allowed|blocked|permiso|denegad|verweigert|refus/i

async function afterTool($: EngineInterface, tool: string, res: unknown) {
  const r = res as { isError?: boolean; deny?: string; result?: unknown }
  if (r.deny !== undefined) return
  const isError = r.isError === true
  const msg = typeof r.result === 'string' ? r.result : JSON.stringify(r.result ?? '')
  // Checkpoint: un Bash correcto, sin ediciones ni subagentes después.
  if (tool === 'Bash') await update($, checkAtom, () => !isError)
  else if (EDIT_TOOLS.has(tool) || tool === 'Agent') await update($, checkAtom, () => false)
  // Una racha de órdenes que edita ficheros ya no es una racha de órdenes: vuelve atrás.
  if (EDIT_TOOLS.has(tool) && !isError) await endRun($, 'edit')
  if (tool !== 'Bash' && tool !== 'Edit' && !EDIT_TOOLS.has(tool)) return
  if (!isError) {
    // Un acierto borra los errores de esa herramienta; una edición marca los demás como «editado después».
    await update($, toolErrAtom, errs => {
      const out: Record<string, boolean> = {}
      for (const [k, v] of Object.entries(errs)) if (!k.startsWith(`${tool}:`)) out[k] = v || EDIT_TOOLS.has(tool)
      return out
    })
    return
  }
  if ((tool === 'Bash' || tool === 'Edit') && !DENIED.test(msg)) await toolFailed($, tool, `${tool}:${msg.slice(0, 120)}`)
}

async function toolFailed($: EngineInterface, tool: string, sig: string) {
  const mode = await read($, modeAtom)
  const route = await read($, routeAtom)
  if (mode === 'off' || route?.isPinned) return
  const errs = await read($, toolErrAtom)
  // La primera vez se apunta; la segunda solo cuenta si hubo una edición entre medias.
  if (!(sig in errs) || !errs[sig]) {
    await update($, toolErrAtom, e => ({ ...e, [sig]: false }))
    return
  }
  const cur = await current($)
  if (!cur || RANK[cur] >= RANK.opus) return
  const up: Tier = cur === 'haiku' ? 'sonnet' : 'opus'
  const effort = route?.effort ?? (await read($, effortAtom)) ?? 'high'
  const proposal: Route = { model: await usable($, up), effort, reason: (await t($)).toolErrors(tool), isPinned: false, isFirst: false }
  await update($, toolErrAtom, () => ({}))
  await update($, runFromAtom, () => null)
  if (mode === 'auto') {
    await update($, routeAtom, () => proposal)
    await update($, pendingAtom, () => null)
    await save($)
  } else {
    await update($, pendingAtom, () => proposal)
  }
  await update($, hiddenAtom, () => false)
  await logDecision($, (await read($, taskAtom)) ?? tool, proposal, mode === 'auto' ? 'applied' : 'suggested', false)
}

// --- Racha de órdenes: empieza, cuenta y vuelve atrás ---------------------------------
async function startRun($: EngineInterface, from: Route) {
  await update($, runFromAtom, () => ({ ...from, isPinned: false, isFirst: false }))
  await update($, runStepsAtom, () => 0)
}

/** Cierra la racha y guarda cuánto duró. Si acabó editando, en Auto vuelve a la ruta de antes. */
async function endRun($: EngineInterface, why: 'edit' | 'task') {
  const from = await read($, runFromAtom)
  if (!from) return
  const n = await read($, runStepsAtom)
  const list = ((await $.store.get('streaks')) as { at: number; requests: number; end: string }[] | undefined) ?? []
  await $.store.set('streaks', [...list, { at: await $.clock.now(), requests: n, end: why }].slice(-50))
  await update($, runFromAtom, () => null)
  await update($, runStepsAtom, () => 0)
  const route = await read($, routeAtom)
  if (why !== 'edit' || (await read($, modeAtom)) !== 'auto' || !route || route.isPinned) return
  const back: Route = { ...from, reason: (await t($)).runEdit }
  await update($, routeAtom, () => back)
  await update($, pendingAtom, () => null)
  await save($)
  await update($, hiddenAtom, () => false)
  await logDecision($, (await read($, taskAtom)) ?? 'Edit', back, 'applied', false)
}

// --- Suelo de riesgo para todo mensaje humano ----------------------------------------
// También los cortos (no se clasifican) y las continuaciones. Solo sube; en Auto cambia ya.
async function raiseToFloor($: EngineInterface, text: string, mode: Mode, isRisk = RISKY.test(text)): Promise<boolean> {
  if (!isRisk) return false
  const route = await read($, routeAtom)
  if (route?.isPinned) return false
  const cur = await current($)
  const effortNow = route?.effort ?? (await read($, effortAtom))
  const isBelow = !cur || RANK[cur] < RANK.opus || !effortNow || EFFORTS.indexOf(effortNow) < EFFORTS.indexOf(MIN_EFFORT)
  if (!isBelow) return false
  const f = applyFloor({ model: cur ?? 'opus', effort: effortNow ?? MIN_EFFORT, risk: true }, text)
  const proposal: Route = { model: await usable($, f.model), effort: f.effort, reason: (await t($)).riskFloor, isPinned: false, isFirst: false }
  await update($, runFromAtom, () => null)
  if (mode === 'auto') {
    await update($, routeAtom, () => proposal)
    await update($, pendingAtom, () => null)
    await save($)
  } else {
    await update($, pendingAtom, () => proposal)
  }
  await update($, hiddenAtom, () => false)
  await logDecision($, text, proposal, mode === 'auto' ? 'applied' : 'suggested', false)
  return true
}

// --- Modelos que la cuenta puede usar ---------------------------------------------
// No hay forma de preguntar el plan; se prueba cada modelo con una petición mínima la primera
// vez que hace falta y se recuerda (un acierto 7 días, un fallo 1 día). Haiku se da por bueno:
// el clasificador ya lo usa.
const OK_TTL = 7 * 24 * 3600_000
const FAIL_TTL = 24 * 3600_000
const HARD_ERRORS = new Set(['model_not_found', 'invalid_request', 'authentication_failed', 'billing_error'])

async function isAvailable($: EngineInterface, tier: Tier): Promise<boolean> {
  if (tier === 'haiku') return true
  const raw = await $.store.get('availability')
  const cache: Availability = typeof raw === 'object' && raw !== null ? (raw as Availability) : {}
  const hit = cache[tier]
  const now = Date.now()
  if (hit && now - hit.at < (hit.isOk ? OK_TTL : FAIL_TTL)) return hit.isOk
  let isOk = true
  try {
    const r = await $.model.complete({ model: tier, maxTokens: 1, timeoutMs: 8000, prompt: '.' })
    // Solo un error que no se pasa solo cuenta como «no disponible»; saturación o red, no.
    if (!r.isAnswered && r.reason === 'api-error' && HARD_ERRORS.has(r.error)) isOk = false
  } catch {
    // El motor rechaza el modelo (p. ej. fuera de la lista availableModels de la organización).
    isOk = false
  }
  await $.store.set('availability', { ...cache, [tier]: { isOk, at: now } })
  return isOk
}

/** El modelo pedido si la cuenta lo tiene; si no, el mejor de los de debajo. */
async function usable($: EngineInterface, tier: Tier): Promise<Tier> {
  for (let i = RANK[tier]; i > 0; i--) {
    const cand = TIERS[i] as Tier
    if (await isAvailable($, cand)) return cand
  }
  return 'haiku'
}

/** Si el modelo no está, avisa y devuelve el que se usará en su lugar. */
async function usableWithNotice($: EngineInterface, tier: Tier): Promise<Tier> {
  const got = await usable($, tier)
  if (got !== tier) $.ui.toast((await t($)).unavailable(LABEL[tier], LABEL[got]))
  return got
}

/** Pone la paleta (o vuelve a la de la app con null) y la recuerda para todas las conversaciones. */
async function setPalette($: EngineInterface, p: Palette | null) {
  await update($, paletteAtom, () => p)
  await $.store.set('palette', p)
}

async function setMode($: EngineInterface, m: Mode) {
  const before = await read($, modeAtom)
  const route = await read($, routeAtom)
  await update($, modeAtom, () => m)
  if (m === 'off') await update($, pendingAtom, () => null)
  await save($)
  // Apagar devuelve el modelo de la app: si era otro, eso también reprocesa.
  if (m === 'off' && before !== 'off' && route && !(await isFresh($))) {
    const app = tierOf(await read($, lastModelAtom))
    if (app && app !== route.model) $.ui.toast((await t($)).offWarn)
  }
}

/** Fija modelo y esfuerzo en esta conversación; devuelve la nota de coste, si la hay. */
async function pin($: EngineInterface, wanted: Tier, effort: Effort) {
  const tier = await usableWithNotice($, wanted)
  const note = (await current($)) === tier ? '' : await costNote($, tier)
  // Fijar otro modelo después de que el enrutador eligiera o propusiera uno es una corrección: se aprende.
  const rc = await routerChoice($)
  if (rc && (await read($, modeAtom)) !== 'off') await learn($, rc, tier, effort)
  await update($, effortAtom, () => null)
  await update($, routeAtom, () => ({ model: tier, effort, reason: '', isPinned: true }))
  await update($, pendingAtom, () => null)
  if ((await read($, modeAtom)) === 'off') await update($, modeAtom, () => 'sugerir')
  await save($)
  return { tier, note }
}

/** Cambia solo el esfuerzo. Con un modelo elegido (fijado o del enrutador) lo mantiene; sin ninguno,
 *  no fija nada: el esfuerzo se aplica al modelo que elija la app. */
async function setEffort($: EngineInterface, effort: Effort) {
  const route = await read($, routeAtom)
  const mode = await read($, modeAtom)
  const s = await t($)
  if (route && mode !== 'off') {
    await update($, routeAtom, () => ({ ...route, effort }))
    await save($)
    return route.isPinned ? s.toastPin(LABEL[route.model], effort, '') : s.toastEffort(effort)
  }
  await update($, effortAtom, () => effort)
  await save($)
  return s.toastEffort(effort)
}

async function setLang($: EngineInterface, lang: Lang) {
  await update($, langAtom, () => lang)
  await $.store.set('lang', lang)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const saved = await $.store.get(await keyOf($))
    await update($, modeAtom, () => (isSaved(saved) ? saved.mode : 'off'))
    await update($, routeAtom, () => (isSaved(saved) ? saved.route : null))
    await update($, effortAtom, () =>
      isSaved(saved) && saved.effort && EFFORTS.includes(saved.effort) ? saved.effort : null,
    )
    await update($, pendingAtom, () => null)
    await update($, spendAtom, () => (isSaved(saved) && isSpend(saved.spend) ? saved.spend : { usd: 0, opusUsd: 0 }))
    await update($, trialAtom, () => (isSaved(saved) && saved.trial && TIERS.includes(saved.trial.target) ? saved.trial : null))
    const learnedCount = (await decisions($)).length
    await update($, learnedAtom, () => learnedCount)
    const stored = await $.store.get('lang')
    let lang: Lang = 'en'
    if (LANGS.includes(stored as Lang)) {
      lang = stored as Lang
    } else {
      try {
        lang = langFromSetting(await $.settings.read({ key: 'language' })) ?? 'en'
      } catch {
        // Sin acceso a los ajustes: se queda en inglés hasta que se elija otro.
      }
    }
    await update($, langAtom, () => lang)
    const palette = await $.store.get('palette')
    if (PALETTES.includes(palette as Palette)) await update($, paletteAtom, () => palette as Palette)
    // La 0.6.0 pintaba la paleta en toda la app con $.theme.set. Se deshace una vez.
    if ((await $.store.get('themeUndone')) !== true) {
      await $.store.set('themeUndone', true)
      if (palette) {
        try {
          await $.theme.clear()
        } catch {
          // Sin pantalla que pinte temas (terminal): no había nada que deshacer.
        }
      }
    }
    await $.command.register({
      name: 'modelo',
      description: 'model-router: auto | sugerir | off | opus high | libre | probar | olvidar | idioma es|en|de|fr',
      argumentHint: '[auto|sugerir|off|libre|log|olvidar|bench|haiku|sonnet|opus|fable] [effort] | probar <sonnet|haiku> [go] | probar ok|no | idioma <es|en|de|fr>',
    })
    return next(e)
  })

  on('command.run', { command: 'modelo' }, async ($, e) => {
    // Admite lo que la pista sugiere tal cual: «[auto]», «<es>», «auto|sugerir».
    const [first = '', second = '', third = ''] = e.args.toLowerCase().replace(/[\[\]<>|,]/g, ' ').trim().split(/\s+/)
    const text = (s: string) => ({ text: s, isTextDisplayOnly: true as const })

    if (['idioma', 'lang', 'language', 'sprache', 'langue'].includes(first)) {
      if (LANGS.includes(second as Lang)) {
        await setLang($, second as Lang)
        return text((await t($)).cmdLang)
      }
    }
    if (MODES.includes(first as Mode)) {
      await setMode($, first as Mode)
      return text((await t($)).cmdMode(first as Mode))
    }
    if (first === 'bench') return text(await bench($))
    if (['probar', 'try', 'testen', 'essayer'].includes(first)) {
      if (OK_WORDS.has(second)) return text(await trialVerdict($, true))
      if (NO_WORDS.has(second)) return text(await trialVerdict($, false))
      if (second === 'haiku' || second === 'sonnet') {
        return text(GO_WORDS.has(third) ? await trialGo($, second) : await trialEstimate($, second))
      }
      return text((await t($)).trialUsage)
    }
    if (first === 'log' || first === 'registro') return text(await showLog($))
    if (['olvidar', 'forget', 'vergessen', 'oublier'].includes(first)) {
      await forget($)
      return text((await t($)).forgotten)
    }
    if (first === 'libre' || first === 'free') {
      await update($, routeAtom, () => null)
      await update($, pendingAtom, () => null)
      await update($, effortAtom, () => null)
      await save($)
      return text((await t($)).cmdFreed)
    }
    if (EFFORTS.includes(first as Effort)) {
      return text(await setEffort($, first as Effort))
    }
    if (TIERS.includes(first as Tier)) {
      const tier = first as Tier
      const effort: Effort = EFFORTS.includes(second as Effort) ? (second as Effort) : 'medium'
      const r = await pin($, tier, effort)
      return text((await t($)).cmdPinned(LABEL[r.tier], effort, r.note))
    }
    const s = await t($)
    const mode = await read($, modeAtom)
    const route = await read($, routeAtom)
    const effort = await read($, effortAtom)
    const now = route
      ? `${LABEL[route.model]} · ${route.effort}${route.isPinned ? ' (pin)' : ''}`
      : `${s.appModel}${effort ? ` · ${effort}` : ''}`
    return text(s.status(mode, now))
  })

  // --- 1. Clasificar el mensaje (solo si esta conversación tiene el enrutador activo)
  on('prompt.submit', async ($, e, next) => {
    const mode = await read($, modeAtom)
    const route = await read($, routeAtom)
    const isHuman = HUMAN_ORIGINS.has(e.origin.kind)
    // Con un modelo fijado no se clasifica, pero el mensaje sigue siendo la tarea que `/modelo probar` repite.
    if (mode !== 'off' && !e.command && !e.isMeta && isHuman && route?.isPinned && e.text.trim().length >= 25) {
      await newTask($, e.text)
    }
    if (mode === 'off' || e.command || e.isMeta || !isHuman || route?.isPinned) return next(e)
    // El suelo de riesgo vale para todo mensaje humano, también los cortos que no se clasifican.
    if (route && e.text.trim().length < 25) {
      await raiseToFloor($, e.text, mode)
      return next(e)
    }

    const r = await classify($, e.text, route ? `${route.model} ${route.effort}` : 'none', examples(await decisions($)))
    // El clasificador también cuesta: cuenta en el gasto (y no en «siempre Opus», que no lo usaría).
    if (r.isAnswered) await addSpend($, costUsd('haiku', r.usage), 0)
    const c = r.isAnswered ? parse(r.text) : null
    if (c && !('same' in c)) {
      await update($, lastPromptAtom, () => e.text)
      await update($, skillAtom, () => null)
      await newTask($, e.text)
    }
    if (c && 'same' in c) await raiseToFloor($, e.text, mode)
    if (!c || 'same' in c) return next(e)
    // Cambiar es gratis en el primer mensaje (aún no hay caché) y cuando la caché ya caducó.
    const isFree = (await isFresh($)) || (await isCold($))
    const run = cheapRun(c)
    const f = applyFloor(run, e.text)
    const s = await t($)
    const reason = f.isFloored ? `${s.riskFloor} · ${c.reason}` : run.isRun ? `${s.runCheap} · ${c.reason}` : c.reason
    const proposal: Route = { model: await usable($, f.model), effort: f.effort, reason, isPinned: false, isFirst: isFree }
    // A dónde volver si una racha de órdenes en Haiku acaba editando: lo que tocaría sin la racha.
    const b = applyFloor(c, e.text)
    const base: Route = { model: await usable($, b.model), effort: b.effort, reason: c.reason, isPinned: false, isFirst: false }

    if (isFree) {
      // Sin caché que perder: se aplica (auto) o se sugiere (sugerir), suba o baje.
      // Con la caché caducada y el mismo modelo, no hay nada que proponer.
      if (!(await isFresh($)) && (await current($)) === proposal.model) {
        await logDecision($, e.text, proposal, 'kept', true)
        return next(e)
      }
      if (mode === 'auto') {
        await update($, routeAtom, () => proposal)
        await update($, pendingAtom, () => null)
        await save($)
        if (run.isRun && !f.isFloored) await startRun($, base)
      } else {
        await update($, pendingAtom, () => proposal)
      }
      await logDecision($, e.text, proposal, mode === 'auto' ? 'applied' : 'suggested', true)
      await update($, hiddenAtom, () => false)
      return next(e)
    }

    // Conversación en marcha: nunca se cambia solo. Solo se sugiere subir de modelo
    // cuando la tarea lo pide; bajar no compensa reprocesar todo el contexto.
    // Bajar a mitad de tarea solo si compensa: una racha de órdenes muy segura (90 %), al menos
    // 8 peticiones desde el último cambio, y la caché nueva se recupera antes de lo que suele
    // durar esa racha. En Auto se aplica; en Sugerir se propone con lo que tarda en recuperarse.
    const cur = await current($)
    const needsMore = cur !== null && RANK[f.model] > RANK[cur]
    // Con riesgo, el suelo se aplica también a mitad de tarea: en Auto cambia ya, aunque cueste caché.
    if (mode === 'auto' && (await raiseToFloor($, e.text, mode, c.risk || RISKY.test(e.text)))) return next(e)
    const paysOff =
      cur !== null &&
      run.isRun &&
      RANK[f.model] < RANK[cur] &&
      !f.isFloored &&
      c.sure >= DOWN_SURE &&
      (await read($, checkAtom)) &&
      (await read($, dwellAtom)) >= MIN_DWELL &&
      (await payback($, cur, f.model)) <= RUN_STREAK
    if (paysOff && mode === 'auto') {
      // Si la racha acaba editando, vuelve a la ruta que llevaba la conversación.
      const prev = await read($, routeAtom)
      await startRun($, prev ?? { ...base, model: cur ?? base.model })
      await update($, routeAtom, () => proposal)
      await update($, pendingAtom, () => null)
      await save($)
      await logDecision($, e.text, proposal, 'applied', false)
      await update($, hiddenAtom, () => false)
      return next(e)
    }
    await update($, pendingAtom, () => (needsMore || paysOff ? proposal : null))
    if (needsMore || paysOff) await update($, hiddenAtom, () => false)
    await logDecision($, e.text, proposal, needsMore || paysOff ? 'suggested' : 'kept', false)
    return next(e)
  }).catch(($, e, next) => next(e))

  // --- 2. Aplicar el modelo de ESTA conversación a cada petición del hilo principal
  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined) {
      // Subagente: su modelo no se toca aquí, pero lo que gasta cuenta en esta conversación
      // (frente a Opus, el modelo que heredaría si todo fuera siempre con Opus).
      const res = yield* next(e)
      const tier = res.usage ? tierOf(res.usage.model) : null
      if (res.usage && tier && (await read($, modeAtom)) !== 'off') {
        await addSpend($, costUsd(tier, res.usage), costUsd('opus', res.usage))
        await addTaskCost($, res.usage)
      }
      return res
    }
    const route = await read($, routeAtom)
    const mode = await read($, modeAtom)
    const effort = await read($, effortAtom)
    const at = await $.clock.now()
    const res = yield* next(
      route && mode !== 'off' ? { ...e, model: route.model, effort: route.effort } : effort ? { ...e, effort } : e,
    )
    if (res.usage) {
      const u = res.usage
      const ctx = u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens
      await update($, ctxAtom, () => ctx)
      await update($, outsAtom, o => [...o, u.output_tokens].slice(-8))
      if (await read($, runFromAtom)) await update($, runStepsAtom, n => n + 1)
      const changed = tierOf(await read($, lastModelAtom)) !== tierOf(u.model)
      await update($, dwellAtom, n => (changed ? 0 : n + 1))
      if (changed) await update($, toolErrAtom, () => ({}))
      await update($, lastModelAtom, () => u.model)
      await update($, lastAtAtom, () => at)
      if (u.ephemeral_1h_input_tokens) await update($, cacheTtlAtom, () => '1h')
      else if (u.ephemeral_5m_input_tokens) await update($, cacheTtlAtom, () => '5m')
      const tier = tierOf(u.model)
      if (tier) {
        await addSpend($, costUsd(tier, u), costUsd('opus', u))
        await addTaskCost($, u)
        await save($)
      }
    }
    return res
  })

  // --- 2b. Anotar la skill que guía la tarea (no cambia nada de lo que lee el modelo)
  // (Sin .catch: reintentar con next(e) expandiría la skill dos veces. Lo nuestro no puede romper la skill.)
  on('skill.prompt', async ($, e, next) => {
    const res = await next(e)
    try {
      const skill = cleanSkill(e.skill)
      if (skill && (await read($, modeAtom)) !== 'off') {
        await update($, skillAtom, () => skill)
        await tagSkill($, skill)
      }
    } catch {
      // Anotar la skill es opcional: si falla, la skill sigue igual.
    }
    return res
  })

  // --- 2c. Subir con pruebas: la misma herramienta falla varias veces en la tarea -----
  // Si el modelo barato tropieza, se sube un nivel aunque el clasificador hubiera bajado.
  // Solo sube, solo en el hilo principal y nunca por encima de Opus ni sobre un modelo fijado.
  // Cuentan solo Bash (salida distinta de 0) y Edit fallidos, y hace falta el mismo error dos veces
  // con una edición en medio. Un acierto de la herramienta borra sus errores. Una denegación de
  // permiso no cuenta. También lleva el checkpoint y la vuelta atrás de una racha de órdenes.
  on('tool.call', async ($, e, next) => {
    const res = await next(e)
    try {
      if (e.agentId === undefined && (await read($, modeAtom)) !== 'off') await afterTool($, e.tool, res)
    } catch {
      // Es opcional: el resultado de la herramienta llega igual.
    }
    return res
  })

  // --- 3. Subagentes sin modelo (contexto propio, sin caché que perder) ------------
  on('tool.call', { tool: 'Agent' }, async ($, e, next) => {
    const mode = await read($, modeAtom)
    const type = e.subagent_type ?? 'general-purpose'
    if (mode !== 'auto' || e.model || type === 'fork' || !GENERIC_AGENTS.has(type)) return next(e)
    let model: Tier | undefined
    if (type === 'Explore') {
      model = 'haiku'
    } else {
      const r = await $.model.complete({
        model: 'haiku',
        effort: 'low',
        maxTokens: 10,
        timeoutMs: 6000,
        system: SUB_RULES,
        prompt: `Subagent task (${e.description}):\n<<<\n${e.prompt.slice(0, 4000)}\n>>>`,
      })
      model = (r.isAnswered ? r.text.toLowerCase().match(/haiku|sonnet|opus/)?.[0] : undefined) as Tier | undefined
    }
    if (!model) return next(e)
    const cap = await current($)
    if (cap && RANK[model] > RANK[cap]) model = cap
    // Suelo de riesgo: una tarea arriesgada va siempre en Opus, aunque la conversación vaya en un modelo menor.
    if (RISKY.test(`${e.description}
${e.prompt}`) && RANK[model] < RANK.opus) model = 'opus'
    if (model === 'fable') model = 'opus'
    model = await usable($, model)
    $.ui.toast((await t($)).subagent(e.description, LABEL[model]))
    return next({ ...e, model: model as 'haiku' | 'sonnet' | 'opus' })
  }).catch(($, e, next) => next(e))

  // --- 4. Botón en el pie, junto al selector de la app: abre el menú de opciones ---
  // (la app de escritorio dibuja botones en el pie, pero no desplegables)
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    const s = await t($)
    const mode = await read($, modeAtom)
    const route = await read($, routeAtom)
    const pending = await read($, pendingAtom)
    const isOpen = await read($, menuAtom)
    const { Box, Button } = $.ui.resolve(e)
    const now =
      mode === 'off'
        ? s.router
        : route?.isPinned
          ? `📌 ${SHORT[route.model]} · ${route.effort}`
          : route
            ? `${s.mode[mode]} · ${SHORT[route.model]} · ${route.effort}`
            : `${s.router} · ${s.mode[mode]}`
    const effortOnly = await read($, effortAtom)
    const label = (!route || mode === 'off') && effortOnly ? `${now} · ${effortOnly}` : now
    const dot = pending && mode !== 'off' ? ' •' : ''
    const engine = await next(e)
    return (
      <Box alignItems="center" columnGap={1}>
        <Button
          key="router-menu"
          variant={isOpen ? 'primary' : 'secondary'}
          label={`↯ ${label}${dot} ${isOpen ? '▴' : '▾'}`}
          onPress={() => update($, menuAtom, v => !v)}
        />
        {engine}
      </Box>
    )
  })

  // --- 4b. El menú: título, modo, fijar modelo, esfuerzo e idioma; lo actual resaltado ---
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || !(await read($, menuAtom))) return next(e)
    const s = await t($)
    const mode = await read($, modeAtom)
    const route = await read($, routeAtom)
    const lang = await read($, langAtom)
    const { Box, Button, Text } = $.ui.resolve(e)
    const pinned = route?.isPinned && mode !== 'off' ? route.model : null
    const activeEffort = route && mode !== 'off' ? route.effort : await read($, effortAtom)
    const close = () => update($, menuAtom, () => false)

    const onMode = async (m: Mode) => {
      const str = await t($)
      // Elegir un modo suelta el modelo fijado y vuelve a dejar decidir al enrutador.
      const r = await read($, routeAtom)
      if (r?.isPinned) await update($, routeAtom, () => ({ ...r, isPinned: false }))
      await setMode($, m)
      $.ui.toast(str.toast[m])
    }
    const onPin = async (tier: Tier) => {
      const str = await t($)
      const effort = (await read($, routeAtom))?.effort ?? (await read($, effortAtom)) ?? 'medium'
      const r = await pin($, tier, effort)
      $.ui.toast(str.toastPin(LABEL[r.tier], effort, r.note))
    }
    const onEffort = async (effort: Effort) => {
      // Solo cambia el esfuerzo: nunca fija un modelo ni reprocesa el contexto.
      $.ui.toast(await setEffort($, effort))
    }
    const palette = await read($, paletteAtom)
    // Pulsar la paleta activa vuelve a los colores de la app.
    const onPalette = async (p: Palette) => {
      const str = await t($)
      const chosen = (await read($, paletteAtom)) === p ? null : p
      await setPalette($, chosen)
      $.ui.toast(chosen ? str.palette[chosen] : str.paletteOff)
    }
    const onLang = async (l: Lang) => {
      await setLang($, l)
      $.ui.toast(STRINGS[l].toastLang)
    }

    // Con paleta elegida, el menú se pinta con sus colores; sin ella, con los de la app.
    const C = palette ? MENU[palette] : null
    const row = (label: string, children: JSX.Element[]) => (
      <Box alignItems="center" columnGap={1}>
        <Box width={10}>
          {C ? <Text color={C.dim}>{label}</Text> : <Text dimColor>{label}</Text>}
        </Box>
        {children}
      </Box>
    )
    // La app de escritorio dibuja el texto de cada botón con su propio color (oscuro):
    // con paleta, cada opción va sobre una pastilla clara (fondo de Box, que sí respeta).
    /** Etiqueta que llena el rectángulo de punta a punta (espacios duros), con ✓ en el centro si es la paleta activa. */
    // Dos celdas menos que el rectángulo: el botón de la app añade su propio margen y, si no cabe, corta el ✓ en «…».
    // El escritorio aún lo cortaba («…»): allí la etiqueta es un solo carácter, centrado en la caja.
    const swatchLabel = (isOn: boolean) => {
      if (!isTerminal) return isOn ? '✓' : ' '
      const n = SWATCH - 2
      const mid = Math.floor((n - 1) / 2)
      return ' '.repeat(mid) + (isOn ? '✓' : ' ') + ' '.repeat(n - 1 - mid)
    }
    // La terminal, en cambio, pinta el texto del botón con el color de su tema (claro sobre
    // oscuro): sobre una pastilla clara no se leería. Allí el texto lleva el color de la paleta.
    const isTerminal = e.surface === 'terminal'
    const chipButton = (key: string, text: string, color: string, onPress: () => unknown) =>
      isTerminal ? (
        <Button key={key} plain label={text} onPress={onPress}>
          <Text color={color}>{text}</Text>
        </Button>
      ) : (
        <Button key={key} plain label={text} onPress={onPress} />
      )
    const opt = (key: string, label: string, isOn: boolean, onPress: () => unknown) => {
      const text = isOn ? `✓ ${label}` : label
      return C ? (
        <Box key={`${key}-chip`} backgroundColor={isOn ? C.on : C.chip} paddingX={1}>
          {chipButton(key, text, isOn ? C.onText : C.chipText, onPress)}
        </Box>
      ) : (
        <Button key={key} label={text} variant={isOn ? 'primary' : 'secondary'} onPress={onPress} />
      )
    }
    const modes: Mode[] = ['off', 'sugerir', 'auto']
    const efforts: Effort[] = ['low', 'medium', 'high', 'xhigh', 'max']
    const spend = await read($, spendAtom)
    const learned = await read($, learnedAtom)
    const pct = spend.opusUsd > 0 ? Math.round((1 - spend.usd / spend.opusUsd) * 100) : 0
    const tested = learned > 0 ? (await decisions($)).filter(d => d.tested).length : 0
    const trialUsd = spend.trialUsd ?? 0
    const onForget = async () => {
      await forget($)
      $.ui.toast((await t($)).forgotten)
    }
    return (
      <Box
        flexDirection="column"
        // En la terminal cada línea cuenta: sin hueco entre filas el menú cabe entero.
        rowGap={isTerminal ? 0 : 1}
        paddingX={1}
        {...(C ? { backgroundColor: C.bg, borderStyle: 'round', borderColor: C.border } : {})}
      >
        <Box justifyContent="space-between" alignItems="center">
          <Text bold color={C?.text}>
            ↯ {s.title}
          </Text>
          <Box alignItems="center" columnGap={1}>
            {/* Selector de paleta: cuatro rectángulos iguales en fila (claro · oscuro · crema clara · crema oscura) */}
            {/* Sin borde: el botón ocupa el rectángulo entero, así que al pasar el ratón se marca entero. */}
            <Box alignItems="center" columnGap={1}>
              {PALETTES.map(p => (
                <Box key={`router-palette-${p}-chip`} width={SWATCH} height={1} overflow="hidden" justifyContent="center" backgroundColor={DOT[p]}>
                  <Button key={`router-palette-${p}`} plain label={swatchLabel(palette === p)} onPress={() => onPalette(p)} />
                </Box>
              ))}
            </Box>
            <Box backgroundColor={C?.chip}>
              {C && isTerminal ? (
                <Button key="router-close" plain label=" ✕ " role="dismiss" onPress={close}>
                  <Text color={C.chipText}> ✕ </Text>
                </Button>
              ) : (
                <Button key="router-close" label="✕" role="dismiss" onPress={close} />
              )}
            </Box>
          </Box>
        </Box>
        {row(s.modeRow, modes.map(m => opt(`router-${m}`, s.mode[m], !pinned && mode === m, () => onMode(m))))}
        {row(s.pinRow, TIERS.map(tier => opt(`router-pin:${tier}`, SHORT[tier], pinned === tier, () => onPin(tier))))}
        {row(
          s.effortRow,
          efforts.map(ef => opt(`router-effort-${ef}`, ef, activeEffort === ef, () => onEffort(ef))),
        )}
        {row(s.langLabel, LANGS.map(l => opt(`router-lang-${l}`, l.toUpperCase(), l === lang, () => onLang(l))))}
        {spend.usd > 0 || learned > 0 || trialUsd > 0
          ? row(s.savingsRow, [
              ...(spend.usd > 0
                ? [
                    <Text key="router-spend" color={C?.text}>
                      {s.savings(fmtUsd(spend.usd), fmtUsd(spend.opusUsd), pct)}
                    </Text>,
                  ]
                : []),
              ...(trialUsd > 0
                ? [
                    <Text key="router-trials" color={C?.dim} dimColor={!C}>
                      {spend.usd > 0 ? '· ' : ''}
                      {s.trialSpend(fmtUsd(trialUsd))}
                    </Text>,
                  ]
                : []),
              ...(learned > 0
                ? [
                    <Text key="router-learned" color={C?.dim} dimColor={!C}>
                      {spend.usd > 0 ? '· ' : ''}
                      {s.learned(learned)}
                      {tested > 0 ? ` ${s.tested(tested)}` : ''}
                    </Text>,
                    opt('router-forget', s.forget, false, onForget),
                  ]
                : []),
            ])
          : null}
      </Box>
    )
  })

  // --- 5. Sugerencia pendiente: solo aparece cuando hay algo que decidir ------------
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const mode = await read($, modeAtom)
    const pending = await read($, pendingAtom)
    const isHidden = await read($, hiddenAtom)
    if (e.props.hasSurvey || mode === 'off' || isHidden || !pending) return next(e)

    const s = await t($)
    const { Box, Button, Text } = $.ui.resolve(e)
    const note = await costNote($, pending.model)
    const accept = async () => {
      await update($, routeAtom, () => ({ ...pending, isPinned: mode !== 'auto' }))
      await update($, pendingAtom, () => null)
      await save($)
    }
    // «Seguir igual» ante una propuesta del primer mensaje (cuando cambiar no costaba nada)
    // es una corrección: aquí bastaba el modelo de ahora. A mitad de conversación no se
    // aprende, porque rechazar puede deberse solo al coste de reprocesar.
    const keep = async () => {
      const cur = await current($)
      const r = await read($, routeAtom)
      if (cur && pending.isFirst) await learn($, pending, cur, r?.effort ?? (await read($, effortAtom)) ?? 'medium')
      await update($, pendingAtom, () => null)
    }
    return (
      <Box>
        <Text dimColor>
          {s.suggested}: {LABEL[pending.model]} · {pending.effort}
          {pending.reason ? ` · ${pending.reason}` : ''}
          {note ? ` · ${note}` : ''}{' '}
        </Text>
        <Button key="apply" label={s.apply} onPress={accept} />
        <Button key="keep" label={s.keep} onPress={keep} />
      </Box>
    )
  })
}
