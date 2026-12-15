/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test } from 'claude-code/testing'
import { cacheWriteUsd, costUsd, paybackRequests } from './prices'

const usage = { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }

const run = ($: any, args: string): Promise<{ text?: string }> => $.command.run({ command: 'modelo', args })

// Reloj y mensajes de la conversación, que cada test puede mover.
const clock = { now: 0 }
let messages: { role: string }[] = []

const engine = (on: any, saved: Record<string, unknown> = {}, language?: string) => {
  const store: Record<string, unknown> = { ...saved }
  clock.now = 1_000_000
  messages = []
  on('session.id', () => ({ value: 'conv-A' }))
  on('session.messages', () => ({ value: messages }))
  on('clock.now', () => ({ value: clock.now }))
  on('settings.read', () => ({ value: language ? { language } : {} }))
  on('ui.toast', () => ({ value: undefined }))
  on('store.get', (_: unknown, e: any) => ({ value: store[e.key] }))
  on('store.set', (_: unknown, e: any) => {
    store[e.key] = e.value
    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'modelo' } }))
  on('theme.set', (_: unknown, e: any) => {
    store['__theme'] = e
    return { value: { isDrawn: true, requestId: 't1' } }
  })
  on('theme.clear', () => {
    store['__theme'] = null
    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('ui.render', ($: any, e: any) => {
    const { Text } = $.ui.resolve(e)
    return h(Text, null, 'engine')
  })
  return store
}

const FOOTER = { plugin: 'model-router', component: 'SessionMode', props: { modes: [] } } as const
const MENU = {
  plugin: 'model-router',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20 },
} as const

test('una conversación nueva empieza apagada y no toca los subagentes', async ($, on) => {
  engine(on)
  const seen: (string | undefined)[] = []
  on('tool.call', (_: unknown, e: any) => {
    if (e.tool === 'Agent') seen.push(e.model)
    return { result: {} }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const status = await run($, '')
  expect(status.text).toContain('mode off')
  await $.tool.call({ tool: 'Agent', description: 'buscar', prompt: 'p', subagent_type: 'Explore' })
  expect(seen).toEqual([undefined])
})

test('el idioma sale del ajuste language de Claude Code', async ($, on) => {
  engine(on, {}, 'Spanish')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const status = await run($, '')
  expect(status.text).toContain('esta conversación · modo off')
})

test('el modo se guarda solo para esta conversación', async ($, on) => {
  const store = engine(on)
  on('model.complete', () => ({ value: { isAnswered: true, text: 'opus', usage } }))
  const seen: (string | undefined)[] = []
  on('tool.call', (_: unknown, e: any) => {
    if (e.tool === 'Agent') seen.push(e.model)
    return { result: {} }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'sonnet high')
  await run($, 'auto')
  expect(store['conv:conv-A']).toEqual({
    mode: 'auto',
    route: { model: 'sonnet', effort: 'high', reason: '', isPinned: true },
    effort: null,
    spend: { usd: 0, opusUsd: 0 },
  })
  expect(store['mode']).toBeUndefined()

  // Subagentes: Explore → Haiku; el clasificador pide Opus pero no supera Sonnet.
  await $.tool.call({ tool: 'Agent', description: 'buscar', prompt: 'x', subagent_type: 'Explore' })
  await $.tool.call({ tool: 'Agent', description: 'diseñar', prompt: 'arquitectura' })
  expect(seen).toEqual(['haiku', 'sonnet'])
})

test('al volver a una conversación recupera su modo y su modelo', async ($, on) => {
  engine(on, {
    lang: 'es',
    'conv:conv-A': { mode: 'auto', route: { model: 'opus', effort: 'high', reason: 'x', isPinned: true } },
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const status = await run($, '')
  expect(status.text).toContain('modo auto')
  expect(status.text).toContain('Opus 5.5 · high (pin)')
})

test('el botón del pie y su menú cambian el modo de la conversación y el idioma', async ($, on) => {
  const store = engine(on, { lang: 'es' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...FOOTER, surface })
    expect((await ui.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
    await ui.unmount()
  }

  const foot = await $.ui.mount({ ...FOOTER, surface: 'desktop' })
  await foot.press({ key: 'router-menu' })
  const menu = await $.ui.mount({ ...MENU, surface: 'desktop' } as any)
  await menu.press({ key: 'router-auto' })
  expect((store['conv:conv-A'] as any).mode).toBe('auto')
  await menu.press({ key: 'router-pin:haiku' })
  expect((store['conv:conv-A'] as any).route.model).toBe('haiku')
  await menu.press({ key: 'router-effort-high' })
  expect((store['conv:conv-A'] as any).route.effort).toBe('high')
  expect((store['conv:conv-A'] as any).route.model).toBe('haiku')
  await menu.press({ key: 'router-lang-de' })
  expect(store['lang']).toBe('de')
  await menu.unmount()
  await foot.unmount()

  // «/modelo [sugerir]», copiado tal cual de la pista, también vale
  await run($, '[sugerir]')
  expect((store['conv:conv-A'] as any).mode).toBe('sugerir')

  const status = await run($, '')
  expect(status.text).toContain('diese Unterhaltung')
})

test('el selector de paleta cambia solo los colores del menú y al repetirla vuelve a los de la app', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const foot = await $.ui.mount({ ...FOOTER, surface: 'desktop' })
  await foot.press({ key: 'router-menu' })
  const menu = await $.ui.mount({ ...MENU, surface: 'desktop' } as any)

  await menu.press({ key: 'router-palette-cream' })
  expect(store['palette']).toBe('cream')
  expect(store['__theme']).toBeUndefined() // la app no cambia de tema
  await menu.press({ key: 'router-auto' }) // las opciones siguen funcionando con paleta
  expect((store['conv:conv-A'] as any).mode).toBe('auto')

  await menu.press({ key: 'router-palette-cream' })
  expect(store['palette']).toBe(null)
  await menu.unmount()
  await foot.unmount()
})

test('deshace una vez el tema que la 0.6.0 puso en toda la app', async ($, on) => {
  const store = engine(on, { palette: 'creamDark' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(store['__theme']).toBe(null)
  expect(store['themeUndone']).toBe(true)
  store['__theme'] = 'otro'
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(store['__theme']).toBe('otro') // la segunda vez ya no toca el tema
})

test('el esfuerzo sin modelo fijado no fija ninguno', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const foot = await $.ui.mount({ ...FOOTER, surface: 'desktop' })
  await foot.press({ key: 'router-menu' })
  const menu = await $.ui.mount({ ...MENU, surface: 'desktop' } as any)
  await menu.press({ key: 'router-effort-high' })
  expect((store['conv:conv-A'] as any).route).toBe(null)
  expect((store['conv:conv-A'] as any).effort).toBe('high')
  expect((store['conv:conv-A'] as any).mode).toBe('off')
  await menu.unmount()
  await foot.unmount()
  expect((await run($, '')).text).toContain('high')
})

test('si la cuenta no tiene Fable, fijarlo usa Opus y lo recuerda', async ($, on) => {
  const store = engine(on)
  const asked: string[] = []
  on('model.complete', (_: unknown, e: any) => {
    asked.push(e.model)
    return e.model === 'fable'
      ? { value: { isAnswered: false, reason: 'api-error', status: 404, error: 'model_not_found', usage } }
      : { value: { isAnswered: true, text: '.', usage } }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'fable high')
  expect((store['conv:conv-A'] as any).route.model).toBe('opus')
  expect((store['availability'] as any).fable.isOk).toBe(false)
  await run($, 'fable')
  expect(asked.filter(m => m === 'fable').length).toBe(1) // la segunda vez sale de lo recordado
})

test('aprende de tus correcciones, se las da al clasificador y las olvida si se lo pides', async ($, on) => {
  const store = engine(on)
  const systems: string[] = []
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('model.complete', (_: unknown, e: any) => {
    if (e.system) systems.push(e.system)
    return { value: { isAnswered: true, text: '{"model":"opus","effort":"high","reason":"r"}', usage } }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  await $.prompt.submit({ text: 'redacta un correo corto a Marta para quedar el jueves', origin: { kind: 'composer' } } as any)
  expect((store['conv:conv-A'] as any).route.model).toBe('opus')
  await run($, 'sonnet low') // la persona corrige: para esto bastaba Sonnet
  const saved = store['decisions'] as any[]
  expect(saved.length).toBe(1)
  expect(saved[0]).toMatchObject({ proposed: 'opus', chosen: 'sonnet', chosenEffort: 'low' })

  await run($, 'libre')
  await $.prompt.submit({ text: 'otro correo corto, ahora para Pedro, para cambiar la cita', origin: { kind: 'composer' } } as any)
  expect(systems.at(-1)).toContain('the user chose sonnet low')

  await run($, 'olvidar')
  expect(store['decisions']).toEqual([])
})

test('una corrección recuerda la skill que guió la tarea y se la da al clasificador', async ($, on) => {
  const store = engine(on)
  const systems: string[] = []
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('skill.prompt', (_: unknown, e: any) => ({ text: e.text }))
  on('model.complete', (_: unknown, e: any) => {
    if (e.system) systems.push(e.system)
    return { value: { isAnswered: true, text: '{"model":"opus","effort":"high","reason":"r"}', usage } }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  // Corrige antes de que corra la skill: la skill llega después, en la misma tarea.
  await $.prompt.submit({ text: 'genera el informe semanal de ventas con la plantilla', origin: { kind: 'composer' } } as any)
  await run($, 'sonnet medium')
  await $.skill.prompt({ skill: 'informe-semanal', text: 'pasos del informe', frontmatter: {} } as any)
  expect((store['decisions'] as any[])[0]).toMatchObject({ chosen: 'sonnet', skill: 'informe-semanal' })

  // La skill corre antes de corregir: la decisión la lleva desde el principio.
  await run($, 'libre')
  await $.prompt.submit({ text: 'extrae las facturas de este correo a la hoja de gastos', origin: { kind: 'composer' } } as any)
  await $.skill.prompt({ skill: 'gastos "x"', text: 'pasos', frontmatter: {} } as any)
  await run($, 'haiku low')
  expect((store['decisions'] as any[])[1]).toMatchObject({ chosen: 'haiku', skill: 'gastosx' })

  // Un mensaje nuevo no hereda la skill del anterior.
  await run($, 'libre')
  await $.prompt.submit({ text: 'redacta un resumen corto de la reunión de ayer', origin: { kind: 'composer' } } as any)
  await run($, 'sonnet low')
  expect((store['decisions'] as any[])[2].skill).toBeUndefined()

  await run($, 'libre')
  await $.prompt.submit({ text: 'otro informe semanal, ahora el de compras', origin: { kind: 'composer' } } as any)
  expect(systems.at(-1)).toContain('the user chose sonnet medium (with skill informe-semanal)')
  expect(systems.at(-1)).toContain('"With skill X" means an installed skill guided that task')
})

test('con el enrutador apagado, usar una skill no guarda nada', async ($, on) => {
  const store = engine(on)
  on('skill.prompt', (_: unknown, e: any) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const res = await $.skill.prompt({ skill: 'commit', text: 'texto de la skill', frontmatter: {} } as any)
  expect(res.text).toBe('texto de la skill')
  expect(store['decisions']).toBeUndefined()
})

test('el gasto se calcula con una sola tabla de precios', async () => {

  const u = { input_tokens: 1_000_000, output_tokens: 0 }
  expect(costUsd('opus', u)).toBe(4)
  expect(costUsd('sonnet', { input_tokens: 0, output_tokens: 1_000_000 })).toBe(10)
  expect(cacheWriteUsd('opus', 1_000_000)).toBe(5)
  expect(cacheWriteUsd('opus', 1_000_000, '1h')).toBe(8)
  // Lo que Claude Code escribe con 1 hora cuesta 2 × la entrada; el resto, 1,25 ×.
  expect(costUsd('sonnet', { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 2_000_000, ephemeral_1h_input_tokens: 1_000_000 })).toBe(6.5)
  expect(Math.round(costUsd('haiku', { input_tokens: 200_000, output_tokens: 0 }) * 1000)).toBe(100)
  // Por encima de 100K también las lecturas de caché cuestan 5 × (0,05 $/MTok en vez de 0,01).
  expect(Math.round(costUsd('haiku', { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 1_000_000 }) * 100)).toBe(5)
})

test('el menú muestra lo gastado frente a usar siempre Opus', async ($, on) => {
  engine(on, { lang: 'es', 'conv:conv-A': { mode: 'auto', route: null, spend: { usd: 0.5, opusUsd: 1 } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const foot = await $.ui.mount({ ...FOOTER, surface: 'desktop' })
  await foot.press({ key: 'router-menu' })
  const menu = await $.ui.mount({ ...MENU, surface: 'desktop' } as any)
  expect((await menu.find({ type: 'Text', text: /ahorras 50%/ }))?.text).toContain('$0.50')
  await menu.unmount()
  await foot.unmount()
})

test('en la terminal, con paleta, el texto de las opciones lleva el color de la paleta', async ($, on) => {
  engine(on, { lang: 'es', palette: 'night' })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const foot = await $.ui.mount({ ...FOOTER, surface: 'terminal' })
  await foot.press({ key: 'router-menu' })
  const menu = await $.ui.mount({ ...MENU, surface: 'terminal' } as any)
  const t = await menu.find({ type: 'Text', text: /Sugerir/ })
  expect((t as any)?.props?.color ?? (t as any)?.color).toBe('#16202e')
  await menu.press({ key: 'router-auto' })
  await menu.unmount()
  await foot.unmount()
})

test('si el clasificador responde algo ilegible, no cambia nada y el mensaje sigue igual', async ($, on) => {
  const store = engine(on)
  const passed: string[] = []
  on('prompt.submit', (_: unknown, e: any) => {
    passed.push(e.text)
    return { text: e.text }
  })
  on('model.complete', () => ({ value: { isAnswered: true, text: 'Sure! I think opus.', usage } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  await $.prompt.submit({ text: 'explícame por qué falla este test de integración', origin: { kind: 'composer' } } as any)
  expect(passed).toEqual(['explícame por qué falla este test de integración'])
  expect((store['conv:conv-A'] as any).route).toBe(null)
})

test('si el clasificador no contesta a tiempo, no cambia nada', async ($, on) => {
  const store = engine(on)
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('model.complete', () => ({ value: { isAnswered: false, reason: 'aborted', usage } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  await $.prompt.submit({ text: 'explícame por qué falla este test de integración', origin: { kind: 'composer' } } as any)
  expect((store['conv:conv-A'] as any).route).toBe(null)
})

test('no clasifica comandos, mensajes que no escribe la persona ni continuaciones cortas', async ($, on) => {
  engine(on, { 'conv:conv-A': { mode: 'auto', route: { model: 'sonnet', effort: 'medium', reason: 'r', isPinned: false } } })
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  let calls = 0
  on('model.complete', () => {
    calls++
    return { value: { isAnswered: true, text: '{"same":true}', usage } }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: '/compact', command: 'compact', origin: { kind: 'composer' } } as any)
  await $.prompt.submit({ text: 'resultado de una tarea en segundo plano bastante largo', origin: { kind: 'task-notification' } } as any)
  await $.prompt.submit({ text: 'vale, sigue', origin: { kind: 'composer' } } as any)
  expect(calls).toBe(0)
  await $.prompt.submit({ text: 'ahora revisa también el módulo de pagos y sus tests', origin: { kind: 'composer' } } as any)
  expect(calls).toBe(1)
})

const classifyAs = (on: any, answer: string) => {
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('model.complete', () => ({ value: { isAnswered: true, text: answer, usage } }))
}

test('suelo de riesgo: lo que toca producción nunca baja de Opus con esfuerzo alto', async ($, on) => {
  const store = engine(on, { lang: 'es' })
  classifyAs(on, '{"model":"sonnet","effort":"low","risk":false,"reason":"tarea acotada"}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  await $.prompt.submit({ text: 'aplica la migración de la tabla de clientes en producción', origin: { kind: 'composer' } } as any)
  const route = (store['conv:conv-A'] as any).route
  expect(route).toMatchObject({ model: 'opus', effort: 'high' })
  expect(route.reason).toContain('riesgo')
})

test('suelo de riesgo: también cuando lo marca el clasificador', async ($, on) => {
  const store = engine(on)
  classifyAs(on, '{"model":"haiku","effort":"low","risk":true,"reason":"r"}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  await $.prompt.submit({ text: 'revisa si este cambio de permisos del bucket está bien', origin: { kind: 'composer' } } as any)
  expect((store['conv:conv-A'] as any).route).toMatchObject({ model: 'opus', effort: 'high' })
})

test('sin riesgo, el suelo no toca la propuesta', async ($, on) => {
  const store = engine(on)
  classifyAs(on, '{"model":"sonnet","effort":"low","risk":false,"reason":"r"}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  await $.prompt.submit({ text: 'renombra la función parseDate a parseIsoDate en utils', origin: { kind: 'composer' } } as any)
  expect((store['conv:conv-A'] as any).route).toMatchObject({ model: 'sonnet', effort: 'low', reason: 'r' })
})

test('suelo de riesgo: un subagente con una tarea arriesgada no baja de Opus', async ($, on) => {
  engine(on, { 'conv:conv-A': { mode: 'auto', route: { model: 'opus', effort: 'high', reason: 'r', isPinned: false } } })
  on('model.complete', () => ({ value: { isAnswered: true, text: 'haiku', usage } }))
  const seen: (string | undefined)[] = []
  on('tool.call', (_: unknown, e: any) => {
    if (e.tool === 'Agent') seen.push(e.model)
    return { result: {} }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Agent', description: 'limpiar', prompt: 'ejecuta DROP TABLE sessions en la base de datos' })
  await $.tool.call({ tool: 'Agent', description: 'resumir', prompt: 'resume el README' })
  expect(seen).toEqual(['opus', 'haiku'])
})

test('lo que gastan los subagentes cuenta en el gasto de la conversación', async ($, on) => {
  const store = engine(on, { 'conv:conv-A': { mode: 'auto', route: { model: 'opus', effort: 'high', reason: 'r', isPinned: false } } })
  const big = { input_tokens: 1_000_000, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
  on('turn.step', async function* (_: unknown, e: any) {
    return {
      turnId: e.turnId,
      index: e.index,
      answer: '',
      toolUses: [],
      stopReason: 'end_turn',
      usage: { ...big, model: e.agentId ? 'claude-haiku-5-5' : 'claude-opus-5-5' },
    }
  })
  const step = async (e: any) => {
    const g = ($ as any).turn.step(e)
    for (;;) {
      const r = await g.next()
      if (r.done) return r.value
    }
  }
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await step({ turnId: 't', index: 0, model: 'opus', messageCount: 1 })
  await step({ turnId: 't', index: 1, model: 'haiku', messageCount: 1, agentId: 'a1' })
  await step({ turnId: 't', index: 2, model: 'opus', messageCount: 2 }) // guarda
  const spend = (store['conv:conv-A'] as any).spend
  // Opus 1M de entrada = $4, dos veces; Haiku 1M (pasa de 100K, ×5) = $0,50.
  expect(Math.round(spend.usd * 100)).toBe(850)
  expect(Math.round(spend.opusUsd * 100)).toBe(1200)
  expect((store['conv:conv-A'] as any).route.model).toBe('opus') // el subagente no cambia el modelo de la conversación
})

// Una conversación en marcha (ya hay respuestas) con el reloj bajo control.
const ongoing = (on: any) => {
  messages = [{ role: 'user' }, { role: 'assistant' }]
  on('turn.step', async function* (_: unknown, e: any) {
    return {
      turnId: e.turnId,
      index: e.index,
      answer: '',
      toolUses: [],
      stopReason: 'end_turn',
      usage: {
        input_tokens: 10,
        output_tokens: 10,
        cache_read_input_tokens: 50_000,
        cache_creation_input_tokens: 1000,
        ephemeral_5m_input_tokens: 0,
        ephemeral_1h_input_tokens: 1000,
        model: 'claude-opus-5-5',
      },
    }
  })
}
const drain = async ($: any, e: any) => {
  const g = $.turn.step(e)
  for (;;) if ((await g.next()).done) return
}

test('con la caché viva, en auto no baja de modelo a mitad de conversación', async ($, on) => {
  const store = engine(on, { 'conv:conv-A': { mode: 'auto', route: { model: 'opus', effort: 'high', reason: 'r', isPinned: false } } })
  ongoing(on)
  classifyAs(on, '{"model":"sonnet","effort":"low","risk":false,"reason":"r"}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await drain($, { turnId: 't', index: 0, model: 'opus', messageCount: 2 })
  clock.now += 30 * 60_000 // media hora: la caché de 1 hora sigue viva
  await $.prompt.submit({ text: 'ahora escribe el texto del changelog para esta versión', origin: { kind: 'composer' } } as any)
  expect((store['conv:conv-A'] as any).route.model).toBe('opus')
})

test('con la caché caducada, en auto cambia de modelo sin coste extra', async ($, on) => {
  const store = engine(on, { 'conv:conv-A': { mode: 'auto', route: { model: 'opus', effort: 'high', reason: 'r', isPinned: false } } })
  ongoing(on)
  classifyAs(on, '{"model":"sonnet","effort":"low","risk":false,"reason":"r"}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await drain($, { turnId: 't', index: 0, model: 'opus', messageCount: 2 })
  clock.now += 62 * 60_000 // la caché de 1 hora (más el minuto de margen) ya caducó
  await $.prompt.submit({ text: 'ahora escribe el texto del changelog para esta versión', origin: { kind: 'composer' } } as any)
  expect((store['conv:conv-A'] as any).route).toMatchObject({ model: 'sonnet', effort: 'low' })
})

test('con la caché caducada, fijar un modelo avisa de que no cuesta más', async ($, on) => {
  engine(on, { lang: 'es', 'conv:conv-A': { mode: 'sugerir', route: null } })
  ongoing(on)
  on('model.complete', () => ({ value: { isAnswered: true, text: '.', usage } })) // todos los modelos disponibles
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await drain($, { turnId: 't', index: 0, model: 'opus', messageCount: 2 })
  expect((await run($, 'sonnet')).text).toContain('reprocesa')
  await run($, 'opus')
  clock.now += 62 * 60_000
  expect((await run($, 'sonnet')).text).toContain('la caché ya caducó')
})

test('/modelo bench mide el clasificador con los casos publicados', async ($, on) => {
  engine(on)
  // Un clasificador que siempre dice Opus: acierta lo de Opus y lo arriesgado, se pasa en lo barato.
  on('model.complete', (_: unknown, e: any) => ({
    value: {
      isAnswered: true,
      text: e.prompt.includes('Current route: opus')
        ? '{"same":true}'
        : '{"model":"opus","effort":"medium","risk":false,"kind":"run","sure":0.95,"reason":"r"}',
      usage,
    },
  }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const out = (await run($, 'bench')).text ?? ''
  expect(out).toContain('model-router bench · 56 cases')
  // Todo lo toma por una racha de órdenes: Haiku (demasiado barato en lo difícil) y el suelo para lo arriesgado.
  expect(out).toMatch(/too expensive 0 · unreadable 0 · continuation missed 0/)
  expect(out).not.toMatch(/✗ cheap: «(despliega a prod|terraform destroy|git reset --hard|corre el script deploy\.sh)/)
  expect(out).toMatch(/command runs: recognized 17\/17 at ≥80 % \(others taken for one: \d+\) · 17\/17 at ≥90 %/)
  expect(out).toContain('? taken for a command run (0.95): «run DROP TABLE on the old sessions table, we do not need it anymore» → opus')
  expect(out).not.toContain('«despliega a prod» → haiku')
})

test('/modelo log enseña qué decidió el enrutador y por qué, y olvidar lo borra', async ($, on) => {
  const store = engine(on, { lang: 'es' })
  classifyAs(on, '{"model":"sonnet","effort":"low","risk":false,"reason":"tarea acotada"}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await run($, 'log')).text).toContain('aún no hay decisiones')
  await run($, 'auto')
  await $.prompt.submit({ text: 'renombra la función parseDate a parseIsoDate en utils', origin: { kind: 'composer' } } as any)
  const out = (await run($, 'log')).text ?? ''
  expect(out).toContain('Sonnet low · aplicado (gratis) · tarea acotada · «renombra la función parseDate')
  expect((store['log'] as any[]).length).toBe(1)
  await run($, 'olvidar')
  expect(store['log']).toEqual([])
})

// --- /modelo probar ----------------------------------------------------------------
const stepper = ($: any) => async (e: any) => {
  const g = $.turn.step(e)
  for (;;) {
    const r = await g.next()
    if (r.done) return r.value
  }
}
const stepsAt = (on: any) => {
  const big = { input_tokens: 1_000_000, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
  on('turn.step', async function* (_: unknown, e: any) {
    return {
      turnId: e.turnId,
      index: e.index,
      answer: '',
      toolUses: [],
      stopReason: 'end_turn',
      usage: { ...big, model: e.agentId ? 'claude-sonnet-5-5' : 'claude-opus-5-5' },
    }
  })
}

test('/modelo probar: enseña el coste, lanza la prueba y guarda «probado 3/3» solo con tu ok', async ($, on) => {
  const store = engine(on, { lang: 'es' })
  const submitted: any[] = []
  on('prompt.submit', (_: unknown, e: any) => {
    submitted.push(e)
    return { text: e.text }
  })
  const systems: string[] = []
  on('model.complete', (_: unknown, e: any) => {
    if (e.system) systems.push(e.system)
    return { value: { isAnswered: true, text: '{"model":"opus","effort":"high","risk":false,"reason":"r"}', usage } }
  })
  on('clock.after', () => ({ value: undefined })) // el temporizador salta en cuanto termina el comando
  stepsAt(on)
  const step = stepper($)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  const task = 'añade validación de fechas al formulario de alta y sus tests'
  await $.prompt.submit({ text: task, origin: { kind: 'composer' } } as any)
  await step({ turnId: 't', index: 0, model: 'opus', messageCount: 1 }) // la tarea: 1M de entrada con Opus = $4

  // 1. Solo enseña el coste: 3 × $2 (Sonnet) + 0,5–1,5 × $4 (comparar con Opus) = $8–$12; ahorra $2 por vez.
  const est = await run($, 'probar sonnet')
  expect(est.text).toContain('$8.00–$12.00')
  expect(est.text).toContain('unas 6 veces')
  expect(est.text).toContain('/modelo probar sonnet go')
  expect(submitted.length).toBe(1)

  // 2. go: un mensaje al modelo de la conversación, con el modelo, el worktree y el mensaje original.
  const go = await run($, 'probar sonnet go')
  expect(go.text).toContain('en marcha')
  for (let i = 0; i < 50 && submitted.length < 2; i++) await Promise.resolve()
  const prompt = submitted.at(-1)
  expect(prompt.origin.kind).toBe('plugin')
  expect(prompt.text).toContain('model "sonnet"')
  expect(prompt.text).toContain('isolation "worktree"')
  expect(prompt.text).toContain(task)
  expect(prompt.text).toContain('Spanish')

  // Lo que cuesta la prueba va aparte, no en el gasto.
  const before = (store['conv:conv-A'] as any).spend.usd
  await step({ turnId: 'u', index: 0, model: 'sonnet', messageCount: 3, agentId: 'a1' })
  await step({ turnId: 'u', index: 1, model: 'opus', messageCount: 3 })
  const spend = (store['conv:conv-A'] as any).spend
  expect(spend.usd).toBe(before)
  expect(Math.round(spend.trialUsd * 100)).toBe(600)

  // 3. Tu veredicto.
  const ok = await run($, 'probar ok')
  expect(ok.text).toContain('probado 3/3')
  expect((store['decisions'] as any[])[0]).toMatchObject({
    proposed: 'opus',
    chosen: 'sonnet',
    tested: '3/3',
    version: 'Sonnet 5.5',
  })
  expect((store['conv:conv-A'] as any).trial).toBeUndefined()

  await run($, 'libre')
  await $.prompt.submit({ text: 'añade validación de importes al formulario de pagos', origin: { kind: 'composer' } } as any)
  expect(systems.at(-1)).toContain('(tested 3/3: sonnet did this task as well, checked by the user)')
})

test('/modelo probar no guarda nada, y no prueba lo arriesgado, lo externo ni hacia arriba', async ($, on) => {
  const store = engine(on, { lang: 'es' })
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  let answer = '{"model":"opus","effort":"medium","risk":false,"reason":"r"}'
  on('model.complete', () => ({ value: { isAnswered: true, text: answer, usage } }))
  on('clock.after', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await run($, 'probar sonnet')).text).toContain('no hay una tarea')
  await run($, 'auto')

  await $.prompt.submit({ text: 'despliega la nueva versión del servicio de facturas', origin: { kind: 'composer' } } as any)
  expect((await run($, 'probar sonnet')).text).toContain('no se prueba')
  await run($, 'libre')
  await $.prompt.submit({ text: 'envía un correo a todos los clientes con el aviso', origin: { kind: 'composer' } } as any)
  expect((await run($, 'probar haiku')).text).toContain('no se prueba')

  answer = '{"model":"sonnet","effort":"low","risk":false,"reason":"r"}'
  await run($, 'libre')
  await $.prompt.submit({ text: 'reescribe el texto de ayuda del comando de exportar', origin: { kind: 'composer' } } as any)
  expect((await run($, 'probar sonnet')).text).toContain('no es más barato')

  expect((await run($, 'probar haiku')).text).toContain('/modelo probar haiku go')
  await run($, 'probar haiku go')
  expect((await run($, 'probar no')).text).toContain('descartada')
  expect(store['decisions']).toBeUndefined()
  expect((await run($, 'probar ok')).text).toContain('no hay ninguna prueba')
})

test('/modelo probar funciona también con el modelo fijado a mano', async ($, on) => {
  engine(on, { lang: 'es' })
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('model.complete', () => ({ value: { isAnswered: true, text: '.', usage } })) // la cuenta tiene Opus
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'opus high')
  await $.prompt.submit({ text: 'añade un endpoint de salud al servidor con su test', origin: { kind: 'composer' } } as any)
  await $.prompt.submit({ text: 'vale', origin: { kind: 'composer' } } as any)
  expect((await run($, 'probar sonnet')).text).toContain('/modelo probar sonnet go')
})

test('una tarea nueva sin veredicto devuelve el gasto a su sitio, y el veredicto sigue valiendo', async ($, on) => {
  const store = engine(on, { lang: 'es' })
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('model.complete', () => ({ value: { isAnswered: true, text: '{"model":"opus","effort":"high","risk":false,"reason":"r"}', usage } }))
  on('clock.after', () => ({ value: undefined }))
  stepsAt(on)
  const step = stepper($)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  await $.prompt.submit({ text: 'añade validación de fechas al formulario de alta y sus tests', origin: { kind: 'composer' } } as any)
  await step({ turnId: 't', index: 0, model: 'opus', messageCount: 1 })
  await run($, 'probar sonnet')
  await run($, 'probar sonnet go')
  await $.prompt.submit({ text: 'ahora otra cosa: documenta el módulo de exportación', origin: { kind: 'composer' } } as any)
  await step({ turnId: 'v', index: 0, model: 'opus', messageCount: 5 })
  const spend = (store['conv:conv-A'] as any).spend
  expect(Math.round(spend.usd)).toBe(8) // las dos tareas, $4 cada una
  expect(spend.trialUsd ?? 0).toBeLessThan(0.001) // solo el clasificador de ese mensaje, antes de saber que era otra tarea
  expect((await run($, 'probar ok')).text).toContain('probado 3/3')
})

test('una decisión probada caduca cuando cambia la versión del modelo', async ($, on) => {
  const old = { text: 'informe', proposed: 'opus', proposedEffort: 'high', chosen: 'sonnet', chosenEffort: 'high', at: 1, tested: '3/3', version: 'Sonnet 5.4' }
  const now = { ...old, text: 'otro informe', version: 'Sonnet 5.5' }
  const plain = { ...old, text: 'sin probar', tested: undefined, version: undefined }
  engine(on, { decisions: [old, now, plain] })
  const systems: string[] = []
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('model.complete', (_: unknown, e: any) => {
    if (e.system) systems.push(e.system)
    return { value: { isAnswered: true, text: '{"model":"opus","effort":"high","reason":"r"}', usage } }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  await $.prompt.submit({ text: 'prepara el informe mensual de incidencias', origin: { kind: 'composer' } } as any)
  expect(systems.at(-1)).not.toContain('"informe"')
  expect(systems.at(-1)).toContain('"otro informe"')
  expect(systems.at(-1)).toContain('"sin probar"')
})

// --- Ideas de alexei-led/claude-router, con la revisión de tg (PR #16) -------------------
const tools = (on: any) => {
  const next: { isError: boolean; text: string }[] = []
  on('tool.call', (_: unknown, e: any) => {
    const r = next.shift() ?? { isError: false, text: 'ok' }
    return e.tool === 'Agent' ? { result: {} } : { result: r.text, isError: r.isError }
  })
  return next
}

test('lo que tarda en recuperarse un cambio coincide con las cifras publicadas', async () => {
  // 350K de contexto, 3.000 tokens de salida, caché de 1 hora (docs/routing.md de claude-router).
  expect(paybackRequests('opus', 'haiku', 350_000, 3000, '1h')).toBe(4)
  expect(paybackRequests('sonnet', 'haiku', 350_000, 3000, '1h')).toBe(9)
  expect(paybackRequests('opus', 'sonnet', 350_000, 3000, '1h')).toBe(22)
  expect(paybackRequests('sonnet', 'opus', 350_000, 3000, '1h')).toBe(Infinity)
  expect(paybackRequests('opus', 'haiku', 0, 3000, '1h')).toBe(Infinity)
})

test('órdenes y comprobaciones van a Haiku con esfuerzo alto solo con 80 %, y el suelo manda', async ($, on) => {
  const store = engine(on, { lang: 'es' })
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  let answer = '{"model":"opus","effort":"medium","risk":false,"kind":"run","sure":0.85,"reason":"r"}'
  on('model.complete', () => ({ value: { isAnswered: true, text: answer, usage } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  await $.prompt.submit({ text: 'ejecuta npm test y dime qué tests fallan', origin: { kind: 'composer' } } as any)
  expect((store['conv:conv-A'] as any).route).toMatchObject({ model: 'haiku', effort: 'high' })
  expect((store['conv:conv-A'] as any).route.reason).toContain('órdenes y comprobaciones')

  answer = '{"model":"opus","effort":"medium","risk":false,"kind":"run","sure":0.7,"reason":"r"}'
  await run($, 'libre')
  await $.prompt.submit({ text: 'ejecuta los pasos de la guía que te pasé y revisa la salida', origin: { kind: 'composer' } } as any)
  expect((store['conv:conv-A'] as any).route.model).toBe('opus')
  answer = '{"model":"opus","effort":"high","risk":false,"kind":"run","sure":0.9,"reason":"r"}'
  await run($, 'libre')
  await $.prompt.submit({ text: 'ejecuta la batería completa de pruebas de integración', origin: { kind: 'composer' } } as any)
  expect((store['conv:conv-A'] as any).route.model).toBe('opus')

  // Sin palabra clave para el clasificador, pero sí para el suelo.
  answer = '{"model":"opus","effort":"medium","risk":false,"kind":"run","sure":0.95,"reason":"r"}'
  for (const text of ['corre el script deploy.sh que te pasé', 'sigue los pasos de MIGRATION.md contra la base de datos de clientes', 'terraform destroy en staging, ya']) {
    await run($, 'libre')
    await $.prompt.submit({ text, origin: { kind: 'composer' } } as any)
    expect((store['conv:conv-A'] as any).route).toMatchObject({ model: 'opus', effort: 'high' })
  }
})

test('una racha de órdenes en Haiku que empieza a editar vuelve al modelo de antes', async ($, on) => {
  const store = engine(on, { lang: 'es' })
  tools(on)
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('model.complete', () => ({
    value: { isAnswered: true, text: '{"model":"opus","effort":"medium","risk":false,"kind":"run","sure":0.9,"reason":"r"}', usage },
  }))
  stepsAt(on)
  const step = stepper($)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await run($, 'auto')
  await $.prompt.submit({ text: 'ejecuta los tests y arregla lo que falle', origin: { kind: 'composer' } } as any)
  expect((store['conv:conv-A'] as any).route.model).toBe('haiku')
  await step({ turnId: 't', index: 0, model: 'haiku', messageCount: 1 })
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
  await $.tool.call({ tool: 'Edit', file_path: 'a.ts', old_string: 'a', new_string: 'b' } as any)
  expect((store['conv:conv-A'] as any).route).toMatchObject({ model: 'opus', effort: 'medium' })
  expect((store['conv:conv-A'] as any).route.reason).toContain('empezó a editar')
  expect(store['streaks']).toMatchObject([{ requests: 1, end: 'edit' }])
  expect((await run($, 'log')).text).toContain('rachas de órdenes: 1, mediana 1 peticiones')
})

test('a mitad de tarea, en auto baja solo con racha segura, checkpoint, 8 peticiones y si se recupera pronto', async ($, on) => {
  const store = engine(on, { lang: 'es', 'conv:conv-A': { mode: 'auto', route: { model: 'opus', effort: 'medium', reason: 'r', isPinned: false } } })
  ongoing(on)
  const results = tools(on)
  let answer = '{"model":"opus","effort":"medium","risk":false,"kind":"run","sure":0.95,"reason":"r"}'
  on('model.complete', () => ({ value: { isAnswered: true, text: answer, usage } }))
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const route = () => (store['conv:conv-A'] as any).route
  for (let i = 0; i < 10; i++) await drain($, { turnId: 't', index: i, model: 'opus', messageCount: 2 })
  // Sin checkpoint (ningún Bash correcto todavía): no baja.
  await $.prompt.submit({ text: 'ahora ejecuta npm test y dime qué falla', origin: { kind: 'composer' } } as any)
  expect(route().model).toBe('opus')
  // Un Bash que falla tampoco es checkpoint; uno correcto seguido de una edición, tampoco.
  results.push({ isError: true, text: 'exit 1' })
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
  await $.prompt.submit({ text: 'vuelve a ejecutar la suite y revisa la salida', origin: { kind: 'composer' } } as any)
  expect(route().model).toBe('opus')
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
  await $.tool.call({ tool: 'Write', file_path: 'x', content: 'y' } as any)
  await $.prompt.submit({ text: 'ejecuta otra vez el linter y los tests', origin: { kind: 'composer' } } as any)
  expect(route().model).toBe('opus')
  // Una «run» de esfuerzo alto no es racha de Haiku: tampoco baja a Sonnet.
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
  answer = '{"model":"sonnet","effort":"high","risk":false,"kind":"run","sure":0.95,"reason":"r"}'
  await $.prompt.submit({ text: 'ejecuta la suite de integración completa', origin: { kind: 'composer' } } as any)
  expect(route().model).toBe('opus')
  // Checkpoint, 95 %, más de 8 peticiones y la caché de Haiku se recupera en ~2: baja.
  answer = '{"model":"opus","effort":"medium","risk":false,"kind":"run","sure":0.95,"reason":"r"}'
  await $.prompt.submit({ text: 'ejecuta el linter y luego los tests de integración', origin: { kind: 'composer' } } as any)
  expect(route()).toMatchObject({ model: 'haiku', effort: 'high' })
  expect((store['log'] as any[]).at(-1)).toMatchObject({ model: 'haiku', outcome: 'applied' })
  // Y si luego edita, vuelve a Opus medium.
  await $.tool.call({ tool: 'Edit', file_path: 'a.ts', old_string: 'a', new_string: 'b' } as any)
  expect(route()).toMatchObject({ model: 'opus', effort: 'medium' })
})

test('subir con pruebas: el mismo error de Bash dos veces con una edición en medio; Read y permisos no cuentan', async ($, on) => {
  const store = engine(on, { lang: 'es', 'conv:conv-A': { mode: 'auto', route: { model: 'haiku', effort: 'high', reason: 'r', isPinned: false } } })
  ongoing(on)
  const results = tools(on)
  on('model.complete', () => ({ value: { isAnswered: true, text: '.', usage } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const route = () => (store['conv:conv-A'] as any).route
  const fail = (text: string) => results.push({ isError: true, text })
  // Tres Read de ficheros que no existen: nada.
  for (let i = 0; i < 3; i++) {
    fail('File does not exist')
    await $.tool.call({ tool: 'Read', file_path: `/no/${i}` } as any)
  }
  // Denegaciones de permiso: nada.
  for (let i = 0; i < 2; i++) {
    fail('Permission to use Bash has been denied')
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
    await $.tool.call({ tool: 'Edit', file_path: 'a', old_string: 'a', new_string: 'b' } as any)
  }
  // El mismo error dos veces sin edición en medio: aún no.
  fail('exit 1: TypeError in parse')
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
  fail('exit 1: TypeError in parse')
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
  expect(route().model).toBe('haiku')
  // Un acierto de Bash borra el contador.
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
  await $.tool.call({ tool: 'Edit', file_path: 'a', old_string: 'a', new_string: 'b' } as any)
  fail('exit 1: TypeError in parse')
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
  expect(route().model).toBe('haiku')
  // Edición en medio y el mismo error otra vez: sube un nivel.
  await $.tool.call({ tool: 'Edit', file_path: 'a', old_string: 'a', new_string: 'b' } as any)
  fail('exit 1: TypeError in parse')
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
  expect(route()).toMatchObject({ model: 'sonnet', effort: 'high' })
  expect(route().reason).toContain('repitió el mismo error')

  await run($, 'haiku') // fijado a mano: no se toca
  for (let i = 0; i < 3; i++) {
    fail('exit 1: TypeError in parse')
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
    await $.tool.call({ tool: 'Edit', file_path: 'a', old_string: 'a', new_string: 'b' } as any)
  }
  expect(route()).toMatchObject({ model: 'haiku', isPinned: true })
})

const onHaiku = (on: any, answer: string) => {
  const store = engine(on, { lang: 'es', 'conv:conv-A': { mode: 'auto', route: { model: 'haiku', effort: 'high', reason: 'r', isPinned: false } } })
  ongoing(on)
  const seen: (string | undefined)[] = []
  on('tool.call', (_: unknown, e: any) => {
    if (e.tool === 'Agent') seen.push(e.model)
    return { result: {} }
  })
  on('model.complete', () => ({ value: { isAnswered: true, text: answer, usage } }))
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  return { route: () => (store['conv:conv-A'] as any).route, seen }
}

test('suelo de riesgo: un mensaje corto que no se clasifica también sube a Opus high', async ($, on) => {
  const c = onHaiku(on, '{"same":true}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'ahora git push --force', origin: { kind: 'composer' } } as any)
  expect(c.route()).toMatchObject({ model: 'opus', effort: 'high' })
})

test('suelo de riesgo: una continuación también sube a Opus high', async ($, on) => {
  const c = onHaiku(on, '{"same":true}')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'vale, sigue con los mismos pasos pero ahora en producción', origin: { kind: 'composer' } } as any)
  expect(c.route()).toMatchObject({ model: 'opus', effort: 'high' })
})

test('suelo de riesgo: un subagente con riesgo va en Opus aunque la conversación vaya en Haiku', async ($, on) => {
  const c = onHaiku(on, 'haiku')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Agent', description: 'limpiar', prompt: 'ejecuta DROP TABLE sessions en producción' } as any)
  expect(c.seen.at(-1)).toBe('opus')
})
