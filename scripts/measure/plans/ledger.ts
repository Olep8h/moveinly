// What the measurement has spent, from each answer's usage, and the limit it must not pass.
// Prices in USD per million tokens (claude-api skill, 2026-12-06).
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

export const BUDGET_USD = 15

export const PRICES = {
  'claude-opus-5-5': { input: 4, output: 20 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
} as const

/** A cache read's share of the input price: a twentieth on Opus 5.5 and Sonnet 5.5. */
const CACHE_READ: Record<keyof typeof PRICES, number> = {
  'claude-opus-5-5': 0.05,
  'claude-sonnet-5-5': 0.05,
  'claude-haiku-5-5': 0.1,
}

export type ModelId = keyof typeof PRICES

export interface Usage {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
}

export function costOf(model: ModelId, usage: Usage): number {
  const price = PRICES[model]
  const input =
    usage.input_tokens +
    (usage.cache_creation_input_tokens ?? 0) * 1.25 +
    (usage.cache_read_input_tokens ?? 0) * CACHE_READ[model]
  return (input * price.input + usage.output_tokens * price.output) / 1e6
}

/** The most one call can cost: its input as estimated, and every output token it is allowed. */
export function worstCaseOf(
  model: ModelId,
  inputTokens: number,
  maxTokens: number,
): number {
  return (
    (inputTokens * PRICES[model].input + maxTokens * PRICES[model].output) / 1e6
  )
}

export function spent(ledgerPath: string): number {
  if (!existsSync(ledgerPath)) return 0
  return readFileSync(ledgerPath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .reduce((sum, line) => sum + (JSON.parse(line) as { usd: number }).usd, 0)
}

export function record(
  ledgerPath: string,
  entry: {
    at: string
    call: string
    model: ModelId
    usd: number
    usage: Usage
  },
) {
  appendFileSync(ledgerPath, `${JSON.stringify(entry)}\n`)
}
