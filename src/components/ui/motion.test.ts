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

/**
 * Menus open with `motion-enter` and close at once: while a closing menu waits for its animation it
 * keeps the focus, and its type-ahead would take the next key (DESIGN.md: an animation never blocks
 * input or focus).
 */
const MENUS = ['context-menu.tsx', 'dropdown-menu.tsx', 'select.tsx']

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
    for (const { name, source } of parts.filter(
      ({ name }) => !MENUS.includes(name),
    ))
      for (const [classes] of source.matchAll(/(['"`])[^'"`]*\1/g))
        if (/:animate-in\b/.test(classes))
          expect(classes, `${name}: ${classes}`).toMatch(/:animate-out\b/)
  })

  it('close a menu at once, so a key pressed after a pick goes to the page, not to the menu', () => {
    for (const { name, source } of parts.filter(({ name }) =>
      MENUS.includes(name),
    ))
      expect(source, name).not.toMatch(/animate-out|motion-exit/)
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
