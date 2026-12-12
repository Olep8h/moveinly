import { describe, expect, it } from 'vitest'
import { stageNeedsScroll } from './stageInView'

const VIEWPORT = 740

describe('stageNeedsScroll', () => {
  it('scrolls when the stage stands under the steps and runs past the screen', () => {
    // A phone: the stage comes after the list and the buttons.
    expect(
      stageNeedsScroll({ top: 780, bottom: 1110 }, { bottom: 700 }, VIEWPORT),
    ).toBe(true)
  })

  it('scrolls when the stage under the steps starts above the screen', () => {
    expect(
      stageNeedsScroll({ top: -40, bottom: 290 }, { bottom: -120 }, VIEWPORT),
    ).toBe(true)
  })

  it('does not scroll when the stage under the steps is already in sight', () => {
    expect(
      stageNeedsScroll({ top: 300, bottom: 640 }, { bottom: 260 }, VIEWPORT),
    ).toBe(false)
  })

  it('never scrolls when the stage stands beside the steps (a wide screen)', () => {
    // Its top is above the list's bottom: the two are side by side.
    expect(
      stageNeedsScroll({ top: 120, bottom: 900 }, { bottom: 700 }, VIEWPORT),
    ).toBe(false)
  })
})
