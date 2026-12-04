import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// A7 (`docs/DESIGN.md`, "Motion"): every dialog, sheet, popover, menu and tooltip comes and goes the
// same way, on the theme's tokens (`motion-enter`, `motion-exit` in `src/styles.css`).
const folder = new URL('./', import.meta.url)
const parts = readdirSync(folder)
  .filter((name) => name.endsWith('.tsx'))
  .map((name) => ({
    name,
    source: readFileSync(new URL(name, folder), 'utf8'),
  }))

/** Each `<variant>:<utility>` in the source, as the variant. */
function variantsOf(source: string, utility: string): string[] {
  const pattern = new RegExp(`([\\w\\[\\]=-]+):${utility}(?![\\w-])`, 'g')
  return [...source.matchAll(pattern)].map((match) => match[1])
}

describe('the ui parts', () => {
  it('enter on the theme’s tokens', () => {
    for (const { name, source } of parts)
      expect(
        variantsOf(source, 'motion-enter'),
        `${name}: every animate-in takes motion-enter`,
      ).toEqual(variantsOf(source, 'animate-in'))
  })

  it('leave on the theme’s tokens', () => {
    for (const { name, source } of parts)
      expect(
        variantsOf(source, 'motion-exit'),
        `${name}: every animate-out takes motion-exit`,
      ).toEqual(variantsOf(source, 'animate-out'))
  })

  it('leave as they came: a class list that enters also leaves', () => {
    for (const { name, source } of parts)
      for (const [classes] of source.matchAll(/(['"`])[^'"`]*\1/g))
        if (/:animate-in\b/.test(classes))
          expect(classes, `${name}: ${classes}`).toMatch(/:animate-out\b/)
  })

  it('name no duration or easing of their own', () => {
    for (const { name, source } of parts) {
      expect(source, name).not.toMatch(/\bduration-\d/)
      expect(source, name).not.toMatch(/\bease-(in|out|linear)\b/)
    }
  })

  it('never transition every property (a layout change would move too)', () => {
    for (const { name, source } of parts)
      expect(source, name).not.toMatch(/\btransition-all\b/)
  })
})
