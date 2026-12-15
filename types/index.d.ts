export type Tier = 'haiku' | 'sonnet' | 'opus' | 'fable'
export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'
export type Mode = 'auto' | 'sugerir' | 'off'
export type Lang = 'es' | 'en' | 'de' | 'fr'
/** Paleta del menú: claro, crema clara, verde salvia, crema oscura, oscuro, azul noche. */
export type Palette = 'light' | 'dark' | 'cream' | 'creamDark' | 'sage' | 'night'

export type Route = {
  model: Tier
  effort: Effort
  reason: string
  /** Fijado a mano (desplegable, /modelo o «Cambiar»): el clasificador ya no lo cambia. */
  isPinned: boolean
  /** Propuesta hecha en el primer mensaje, cuando cambiar aún no costaba nada. */
  isFirst?: boolean
}

/** Lo que se guarda por conversación en $.store, bajo `conv:<session id>`. */
export type Saved = {
  mode: Mode
  route: Route | null
  /** Esfuerzo elegido sin fijar modelo: se aplica al modelo de la app. Ausente en datos de antes de la 0.7.1. */
  effort?: Effort | null
  /** Gasto de esta conversación. Ausente en datos de antes de la 1.0; sin subagentes antes de la 1.2. */
  spend?: Spend
  /** Prueba de `/modelo probar` en curso o propuesta (desde la 1.7). */
  trial?: Trial | null
}

/** Una prueba de `/modelo probar`: ¿puede un modelo más barato hacer la última tarea? */
export type Trial = {
  /** El modelo que se prueba. */
  target: Tier
  /** El modelo que hizo la tarea. */
  from: Tier
  effort: Effort
  /** El mensaje de la tarea, entero (solo vive en esta conversación; se guardan 160 caracteres). */
  text: string
  /** `estimate`: se enseñó el coste y falta `go`; `running`: lanzada (su gasto va aparte);
   *  `done`: empezaste otra tarea sin dar veredicto (el gasto vuelve a contar normal). */
  phase: 'estimate' | 'running' | 'done'
}

/** Lo que costó la última tarea en cada modelo (hilo principal y subagentes), para estimar una prueba. */
export type TaskCost = Record<Tier, number>

/** Lo gastado en una conversación (hilo principal, subagentes y clasificador) y lo que habría costado lo mismo siempre con Opus, en dólares. */
export type Spend = {
  usd: number
  opusUsd: number
  /** Lo que costaron las pruebas de `/modelo probar`: aparte, no cuenta en `usd` (desde la 1.7). */
  trialUsd?: number
}

/** Una decisión tuya que corrige al enrutador: se guarda en $.store (`decisions`) y se da como ejemplo al clasificador. */
export type Decision = {
  /** Comienzo del mensaje que se clasificó. */
  text: string
  proposed: Tier
  proposedEffort: Effort
  chosen: Tier
  chosenEffort: Effort
  at: number
  /** La skill que guió la tarea, si se usó una (desde la 1.6): explica por qué bastó un modelo más barato. */
  skill?: string
  /** Probado con `/modelo probar` y aprobado por ti (desde la 1.7): «3/3». */
  tested?: string
  /** Versión del modelo probado («Sonnet 5.5»): la decisión caduca si cambia. */
  version?: string
}

/** Qué hizo el enrutador con un mensaje: lo aplicó, lo sugirió o siguió igual. */
export type LogOutcome = 'applied' | 'suggested' | 'kept'

/** Una decisión del enrutador, para `/modelo log`. Solo en este equipo, las últimas 50. */
export type LogEntry = {
  at: number
  /** Comienzo del mensaje (80 caracteres). */
  text: string
  model: Tier
  effort: Effort
  reason: string
  outcome: LogOutcome
  /** Se cambió gratis: primer mensaje o caché caducada. */
  isFree: boolean
}

/** Si la cuenta puede usar un modelo, comprobado con una petición mínima, y cuándo. */
export type Availability = Partial<Record<Tier, { isOk: boolean; at: number }>>

declare module 'claude-code' {
  interface PluginState {
    'model-router': {
      route: Route | null
      /** Sugerencia pendiente de confirmar (cambiar ahora reprocesaría el contexto). */
      pending: Route | null
      mode: Mode
      /** Esfuerzo elegido sin fijar modelo (se aplica al modelo de la app). */
      effort: Effort | null
      lang: Lang
      isHidden: boolean
      /** Menú de opciones abierto encima del cuadro de texto. */
      isMenuOpen: boolean
      /** Paleta elegida en el selector de paleta; null = la de la app. Global, como el idioma. */
      palette: Palette | null
      /** Tokens de contexto de la última petición del hilo principal. */
      ctx: number
      /** Modelo que respondió la última petición del hilo principal. */
      lastModel: string | null
      /** Cuánto dura lo último que el hilo principal escribió en caché (cambia el precio de cambiar de modelo). */
      cacheTtl: '5m' | '1h' | null
      /** Cuándo empezó la última petición del hilo principal ($.clock.now()): de ahí cuenta la vida de la caché. */
      lastAt: number | null
      /** Último mensaje clasificado, para recordar tu decisión si corriges al enrutador. */
      lastPrompt: string | null
      /** Gasto de esta conversación frente a usar siempre Opus. */
      spend: Spend
      /** Cuántas decisiones tuyas tiene en cuenta el clasificador. */
      learned: number
      /** La última skill usada en esta conversación desde el último mensaje clasificado. */
      skill: string | null
      /** Prueba de `/modelo probar` de esta conversación. */
      trial: Trial | null
      /** Lo que lleva costado la tarea actual en cada modelo, desde que empezó. */
      taskCost: TaskCost
      /** La tarea actual: el último mensaje clasificado como nuevo o, con un modelo fijado, el último de 25 caracteres o más. */
      task: string | null
      /** Tokens de salida de las últimas 8 peticiones del hilo principal (para estimar cuándo compensa cambiar). */
      outs: number[]
      /** Peticiones del hilo principal desde el último cambio de modelo. */
      dwell: number
      /** Errores de Bash y Edit en la tarea actual (herramienta y comienzo del error), y si hubo una edición después. */
      toolErrors: Record<string, boolean>
      /** Ruta a la que volver si una racha de órdenes en Haiku acaba editando ficheros; null sin racha. */
      runFrom: Route | null
      /** Peticiones del hilo principal desde que empezó la racha de órdenes. */
      runSteps: number
      /** Checkpoint: el último Bash del hilo principal fue bien y no hubo Edit, Write ni Agent después. */
      checkpoint: boolean
    }
  }
}
