import { describe, expect, it } from 'vitest'
import { HOME_STEPS } from '../steps'
import { REVEAL_TOTAL_MS } from '../reveal/timeline'
import {
  AFTER_DEMO_MS,
  OVERVIEW_REST_MS,
  overviewDwell,
  stepDwell,
} from './dwell'

describe('how long a step stands', () => {
  it('is 4 s for a still picture, and the whole demo and a rest for a step that plays one', () => {
    expect(stepDwell(0)).toBe(4000)
    expect(stepDwell(4500)).toBe(4500 + AFTER_DEMO_MS)
    expect(stepDwell(1000)).toBe(4000)
  })

  it('lets every demo of the home page end before the next step', () => {
    for (const { demoMs } of HOME_STEPS)
      expect(stepDwell(demoMs) - demoMs).toBeGreaterThanOrEqual(AFTER_DEMO_MS)
  })

  it('waits for the plan that draws itself, when it still does', () => {
    expect(overviewDwell(false)).toBe(OVERVIEW_REST_MS)
    expect(overviewDwell(true)).toBe(REVEAL_TOTAL_MS + OVERVIEW_REST_MS)
  })
})
