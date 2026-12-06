import { describe, expect, it } from 'vitest'
import { costOf, worstCaseOf } from './ledger'

describe('the measurement ledger', () => {
  it('prices a call by its usage', () => {
    expect(
      costOf('claude-opus-5-5', { input_tokens: 5000, output_tokens: 10000 }),
    ).toBeCloseTo(0.22, 6)
    expect(
      costOf('claude-haiku-5-5', { input_tokens: 1_000_000, output_tokens: 0 }),
    ).toBeCloseTo(0.1, 6)
  })

  it('counts cache writes and reads at their own rates', () => {
    expect(
      costOf('claude-sonnet-5-5', {
        input_tokens: 0,
        output_tokens: 0,
        cache_creation_input_tokens: 1_000_000,
        cache_read_input_tokens: 1_000_000,
      }),
    ).toBeCloseTo(2.5 + 0.2, 6)
  })

  it('bounds a call by every output token it may spend', () => {
    expect(worstCaseOf('claude-opus-5-5', 6000, 32000)).toBeCloseTo(
      0.024 + 0.64,
      6,
    )
  })
})
