import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACCENT, canvasTheme } from './theme'

const css = readFileSync(new URL('../../styles.css', import.meta.url), 'utf8')

describe('the canvas blue', () => {
  it('is the blue of the interface (--primary), so a selection has one colour', () => {
    expect(css).toContain(`--primary: ${ACCENT};`)
    expect(canvasTheme.accent).toBe(ACCENT)
    expect(canvasTheme.ghostStroke).toBe(ACCENT)
  })

  it('fills with the same blue', () => {
    const [r, g, b] = [1, 3, 5].map((at) =>
      Number.parseInt(ACCENT.slice(at, at + 2), 16),
    )
    expect(canvasTheme.draftFill).toBe(`rgba(${r}, ${g}, ${b}, 0.08)`)
    expect(canvasTheme.ghostFill).toBe(`rgba(${r}, ${g}, ${b}, 0.12)`)
  })
})
