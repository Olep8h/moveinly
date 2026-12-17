import { describe, expect, it } from 'vitest'
import { stageNeedsScroll } from './stageInView'

const VIEWPORT = 740

describe('stageNeedsScroll', () => {
  it('scrolls when the stage over the steps has gone off the top of the screen', () => {
    // A phone scrolled down to the list: the stage comes before it.
    expect(
      stageNeedsScroll(
        { top: -300, bottom: 170 },
        { top: 190, bottom: 640 },
        VIEWPORT,
      ),
    ).toBe(true)
  })

  it('does not scroll when the stage over the steps is in sight', () => {
    expect(
      stageNeedsScroll(
        { top: 10, bottom: 480 },
        { top: 500, bottom: 950 },
        VIEWPORT,
      ),
    ).toBe(false)
  })

  it('scrolls when the stage stands under the steps and runs past the screen', () => {
    expect(
      stageNeedsScroll(
        { top: 780, bottom: 1110 },
        { top: 250, bottom: 700 },
        VIEWPORT,
      ),
    ).toBe(true)
  })

  it('never scrolls when the stage stands beside the steps (a wide screen)', () => {
    expect(
      stageNeedsScroll(
        { top: 120, bottom: 900 },
        { top: 240, bottom: 700 },
        VIEWPORT,
      ),
    ).toBe(false)
  })
})
