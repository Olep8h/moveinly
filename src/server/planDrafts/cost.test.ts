import { describe, expect, it } from 'vitest'
import { PRICES } from '../../../scripts/measure/plans/ledger'
import {
  OPUS_PRICE,
  WORST_CASE_MICRO_USD,
  costMicroUsdOf,
  inputTokensOf,
} from './cost'

describe('costMicroUsdOf', () => {
  it('prices input and output tokens as Opus 5.5', () => {
    // 20 000 in at 4 USD and 3 000 out at 20 USD a million: 0.08 + 0.06 USD.
    expect(costMicroUsdOf({ input_tokens: 20_000, output_tokens: 3_000 })).toBe(
      140_000,
    )
  })

  it('counts cache writes at 1.25 and reads at a twentieth of an input token', () => {
    expect(
      costMicroUsdOf({
        input_tokens: 0,
        output_tokens: 0,
        cache_creation_input_tokens: 1000,
        cache_read_input_tokens: 1000,
      }),
    ).toBe(5000 + 200)
  })

  it('rounds up to a whole millionth', () => {
    expect(
      costMicroUsdOf({
        input_tokens: 0,
        output_tokens: 0,
        cache_read_input_tokens: 1,
      }),
    ).toBe(1)
  })

  it('uses the prices the measurement used', () => {
    expect(OPUS_PRICE).toEqual(PRICES['claude-opus-5-5'])
  })

  it('takes the worst case of one call as 27 000 tokens in and 16 000 out', () => {
    expect(WORST_CASE_MICRO_USD).toBe(27_000 * 4 + 16_000 * 20)
  })
})

describe('inputTokensOf', () => {
  it('counts the cached tokens too, so a log with the cache reads as one without', () => {
    expect(inputTokensOf({ input_tokens: 10, output_tokens: 5 })).toBe(10)
    expect(
      inputTokensOf({
        input_tokens: 10,
        output_tokens: 5,
        cache_creation_input_tokens: 200,
        cache_read_input_tokens: 3000,
      }),
    ).toBe(3210)
  })
})
