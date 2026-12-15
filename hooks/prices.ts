import type { Tier } from '../types'

// Precios de la API de Anthropic en dólares por millón de tokens.
// Fuente: https://platform.claude.com/docs/en/about-claude/pricing (comprobado el 2026-12-01).
// Es el único sitio con precios: cuando cambien, se actualiza aquí y nada más.
// Escribir en caché cuesta 1,25 × la entrada si dura 5 minutos y 2 × si dura 1 hora;
// Claude Code suele escribir con 1 hora, y el uso de cada petición dice cuánto de cada.

export type Price = { input: number; output: number; cacheRead: number }

export const PRICES: Record<Tier, Price> = {
  haiku: { input: 0.1, output: 0.5, cacheRead: 0.01 },
  sonnet: { input: 2, output: 10, cacheRead: 0.1 },
  opus: { input: 4, output: 20, cacheRead: 0.2 },
  fable: { input: 8, output: 40, cacheRead: 0.2 },
}

/**
 * Haiku cobra 5 × más (entrada, salida, lecturas y escrituras de caché) cuando la petición
 * pasa de 100K tokens de entrada, contando las lecturas y escrituras de caché.
 */
const HAIKU_LONG = 100_000
const CACHE_WRITE_5M = 1.25
const CACHE_WRITE_1H = 2

export type CacheTtl = '5m' | '1h'

export type Usage = {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens?: number
  cache_creation_input_tokens?: number
  /** La parte de las escrituras que dura 1 hora; el resto se cobra como 5 minutos. */
  ephemeral_1h_input_tokens?: number
}

/** Coste en dólares de una petición con el uso dado, si la hubiera hecho `tier`. */
export function costUsd(tier: Tier, u: Usage): number {
  const read = u.cache_read_input_tokens ?? 0
  const write = u.cache_creation_input_tokens ?? 0
  const write1h = Math.min(u.ephemeral_1h_input_tokens ?? 0, write)
  const total = u.input_tokens + read + write
  const k = tier === 'haiku' && total > HAIKU_LONG ? 5 : 1
  const p = PRICES[tier]
  const writeUsd = (write - write1h) * p.input * CACHE_WRITE_5M + write1h * p.input * CACHE_WRITE_1H
  return (k * (u.input_tokens * p.input + writeUsd + read * p.cacheRead + u.output_tokens * p.output)) / 1e6
}

/** Escribir en caché `n` tokens de contexto con el modelo nuevo (lo que cuesta cambiar a mitad). */
export function cacheWriteUsd(tier: Tier, n: number, ttl: CacheTtl = '5m'): number {
  return costUsd(tier, {
    input_tokens: 0,
    output_tokens: 0,
    cache_creation_input_tokens: n,
    ephemeral_1h_input_tokens: ttl === '1h' ? n : 0,
  })
}

/**
 * ¿En cuántas peticiones recupera `to` lo que cuesta escribir su caché al cambiar desde `from`?
 * Escribir `ctx` tokens en la caché de `to`, dividido por lo que se ahorra en cada petición con la
 * caché caliente (`ctx` leído de caché y `out` tokens de salida). Infinity si `to` no ahorra.
 * A 350K tokens, 3.000 de salida y caché de 1 hora: de Opus a Haiku 4, de Sonnet a Haiku 9,
 * de Opus a Sonnet 22 (las cifras de alexei-led/claude-router, docs/routing.md).
 */
export function paybackRequests(from: Tier, to: Tier, ctx: number, out: number, ttl: CacheTtl = '5m'): number {
  if (ctx <= 0) return Infinity
  const warm = (tier: Tier) => costUsd(tier, { input_tokens: 0, output_tokens: out, cache_read_input_tokens: ctx })
  const saving = warm(from) - warm(to)
  return saving > 0 ? Math.ceil(cacheWriteUsd(to, ctx, ttl) / saving) : Infinity
}
