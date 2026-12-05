import { describe, expect, it } from 'vitest'
import { revealStep } from './revealStep'

describe('revealStep', () => {
  it('gives a part its animation from the timeline, keeping its own style', () => {
    const props = revealStep('item', 2, { opacity: 1 })
    expect(props['data-reveal-step']).toBe('')
    expect(props.style).toMatchObject({
      opacity: 1,
      '--reveal': 'reveal-land 450ms var(--ease-land) 1970ms both',
    })
  })

  it('may play other keyframes on the same timing', () => {
    expect(revealStep('door', 0, {}, 'draw').style).toMatchObject({
      '--reveal': 'reveal-draw 300ms var(--ease-move) 1450ms both',
    })
  })

  it('refuses a part the picture does not have', () => {
    expect(() => revealStep('item', 9)).toThrow()
  })
})
