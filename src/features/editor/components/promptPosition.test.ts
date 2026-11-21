import { describe, expect, it } from 'vitest'
import { PROMPT_WIDTH_PX, promptPosition } from './promptPosition'

const size = { width: 1200, height: 800 }

describe('promptPosition', () => {
  it('goes under the measured line, centred on it', () => {
    const at = promptPosition({ x: 300, y: 200 }, { x: 500, y: 220 }, size)
    expect(at).toEqual({ left: 400 - PROMPT_WIDTH_PX / 2, top: 236 })
  })

  it('goes above the line when there is no room below', () => {
    const at = promptPosition({ x: 300, y: 700 }, { x: 500, y: 720 }, size)
    expect(at.top).toBeLessThan(700 - 16)
    expect(at.top).toBeGreaterThanOrEqual(16)
  })

  it('stays inside the workspace and clear of the side panels', () => {
    expect(promptPosition({ x: 0, y: 100 }, { x: 10, y: 100 }, size).left).toBe(
      16,
    )
    const right = promptPosition({ x: 1150, y: 100 }, { x: 1190, y: 100 }, size)
    expect(right.left).toBe(1200 - 256 - PROMPT_WIDTH_PX)
  })

  it('is placed under the line while the size of the workspace is not known', () => {
    expect(
      promptPosition({ x: 300, y: 200 }, { x: 500, y: 200 }, null),
    ).toEqual({
      left: 400 - PROMPT_WIDTH_PX / 2,
      top: 216,
    })
  })
})
