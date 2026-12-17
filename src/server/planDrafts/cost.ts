// What a call cost, from the usage the API reports. Prices of Claude Opus 5.5 in USD per million
// tokens (the measurement's `PRICES`, `scripts/measure/plans/ledger.ts`), which is the same number
// as millionths of a dollar per token: the cost is kept in millionths (`cost_micro_usd`).
import { INPUT_ESTIMATE_TOKENS, PLAN_DRAFT_MAX_TOKENS } from './limits'

export const OPUS_PRICE = { input: 4, output: 20 } as const
/** A cache write costs 1.25 times an input token, a cache read of Opus 5.5 a twentieth (0.20 USD a million). */
const CACHE_WRITE = 1.25
const CACHE_READ = 0.05

export interface Usage {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
}

/** Every token that went in: the API counts those written to and read from its cache apart. */
export const inputTokensOf = (usage: Usage): number =>
  usage.input_tokens +
  (usage.cache_creation_input_tokens ?? 0) +
  (usage.cache_read_input_tokens ?? 0)

/** The cost in millionths of a dollar, rounded up. */
export function costMicroUsdOf(usage: Usage): number {
  const input =
    usage.input_tokens +
    (usage.cache_creation_input_tokens ?? 0) * CACHE_WRITE +
    (usage.cache_read_input_tokens ?? 0) * CACHE_READ
  return Math.ceil(
    input * OPUS_PRICE.input + usage.output_tokens * OPUS_PRICE.output,
  )
}

/** The most one call can cost: the estimated input and every output token it may write. */
export const WORST_CASE_MICRO_USD = costMicroUsdOf({
  input_tokens: INPUT_ESTIMATE_TOKENS,
  output_tokens: PLAN_DRAFT_MAX_TOKENS,
})
