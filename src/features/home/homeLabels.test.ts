import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// A label that grows on a narrow stage (`home-label` in `src/styles.css`) is always a `g`: Safari
// ignores `transform-box` on an SVG `text` and scales it about the picture's corner, so the label
// lands outside the drawing (mobile audit, finding 14).
const folder = new URL('./', import.meta.url)
const sources = readdirSync(folder, { recursive: true })
  .map(String)
  .filter((name) => name.endsWith('.tsx'))
  .map((name) => ({
    name,
    source: readFileSync(new URL(name, folder), 'utf8'),
  }))

/** The tag of every element whose class list names `home-label`. */
function labelTags(source: string): string[] {
  const tags: string[] = []
  for (const match of source.matchAll(/className="[^"]*\bhome-label\b/g)) {
    const opening = source.lastIndexOf('<', match.index)
    tags.push(/^<(\w+)/.exec(source.slice(opening))?.[1] ?? '')
  }
  return tags
}

describe('the home pictures’ labels', () => {
  it('are groups, never a bare text', () => {
    const tags = sources.flatMap(({ name, source }) =>
      labelTags(source).map((tag) => `${name}: ${tag}`),
    )
    expect(tags.length).toBeGreaterThan(5)
    expect(tags.filter((each) => !each.endsWith(': g'))).toEqual([])
  })
})
