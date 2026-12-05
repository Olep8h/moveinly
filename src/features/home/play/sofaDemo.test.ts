import { describe, expect, it } from 'vitest'
import { SOFA_START, sofaVerdict } from './sofaPlay'
import { SOFA_DEMO_END, SOFA_DEMO_MS, sofaDemoAt } from './sofaDemo'
import type { SofaVerdict } from './sofaPlay'

/** The verdicts the demo shows, in order, each once however long it lasts. */
function verdictsShown(): SofaVerdict[] {
  const shown: SofaVerdict[] = []
  for (let ms = 0; ms <= SOFA_DEMO_MS; ms += 10) {
    const verdict = sofaVerdict(sofaDemoAt(ms).sofa)
    if (shown.at(-1) !== verdict) shown.push(verdict)
  }
  return shown
}

describe('the sofa’s demo on step 4 (H2)', () => {
  it('lasts at most 5 s', () => {
    expect(SOFA_DEMO_MS).toBeLessThanOrEqual(5000)
  })

  it('starts where the sofa stands and ends in a good place', () => {
    expect(sofaDemoAt(0).sofa).toEqual(SOFA_START)
    expect(sofaDemoAt(SOFA_DEMO_MS).sofa).toEqual(SOFA_DEMO_END)
    expect(sofaDemoAt(SOFA_DEMO_MS + 1000).sofa).toEqual(SOFA_DEMO_END)
    expect(sofaVerdict(SOFA_DEMO_END)).toBe('fits')
  })

  it('shows it fitting, then blocking the door, then fitting again, and never on the table', () => {
    expect(verdictsShown()).toEqual(['fits', 'blocks-door', 'fits'])
  })

  it('holds the sofa in front of the door long enough to read it', () => {
    let blocked = 0
    for (let ms = 0; ms <= SOFA_DEMO_MS; ms += 10)
      if (sofaVerdict(sofaDemoAt(ms).sofa) === 'blocks-door') blocked += 10
    expect(blocked).toBeGreaterThanOrEqual(800)
  })

  it('the cursor holds the sofa only while it moves, and is gone at the end', () => {
    expect(sofaDemoAt(0).cursor?.pressed).toBe(false)
    const moving = sofaDemoAt(SOFA_DEMO_MS / 3)
    expect(moving.cursor?.pressed).toBe(true)
    expect(sofaDemoAt(SOFA_DEMO_MS).cursor).toBeNull()
  })
})
