import { describe, expect, it } from 'vitest'
import { FRESH_DEMO, demoVisitAfter } from './demoVisit'

const LAST = 5
const playing = {
  step: 2,
  isMoving: true,
  isPaused: false,
  canToggle: true,
  isByHand: false,
}
const ended = { ...playing, step: LAST, isMoving: false, canToggle: false }
const byHand = { ...ended, step: 3, isByHand: true }

describe('demoVisitAfter', () => {
  it('counts nothing while the steps play, the last one too', () => {
    expect(demoVisitAfter(FRESH_DEMO, playing, LAST)).toEqual(FRESH_DEMO)
    const onLast = { ...playing, step: LAST }
    expect(demoVisitAfter(FRESH_DEMO, onLast, LAST)).toEqual(FRESH_DEMO)
  })

  it('is played once the last step has had its time', () => {
    expect(demoVisitAfter(FRESH_DEMO, ended, LAST)).toEqual({
      hasInteracted: false,
      completed: 'played',
    })
  })

  it('is by hand when the visitor took over and reached the last step', () => {
    const took = demoVisitAfter(FRESH_DEMO, byHand, LAST)
    expect(took).toEqual({ hasInteracted: true, completed: null })
    expect(demoVisitAfter(took, { ...byHand, step: LAST }, LAST)).toEqual({
      hasInteracted: true,
      completed: 'by-hand',
    })
  })

  it('stays as it ended first', () => {
    const played = demoVisitAfter(FRESH_DEMO, ended, LAST)
    expect(
      demoVisitAfter(played, { ...byHand, step: LAST }, LAST).completed,
    ).toBe('played')
  })
})
