import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sizesFromBonamiPage } from './bonamiPage'

const page = readFileSync(
  new URL('./fixtures/bonami-page.html', import.meta.url),
  'utf8',
)

describe('sizesFromBonamiPage', () => {
  it("reads Šířka, Hloubka and Výška; ignores the base part's depth", () => {
    expect(sizesFromBonamiPage(page)).toEqual({
      width: 2620,
      depth: 1490,
      height: 880,
    })
  })

  it('reads Délka as a length', () => {
    expect(
      sizesFromBonamiPage(
        '{"dimensions":[{"name":"Šířka","value":"90 cm"},{"name":"Délka","value":"180 cm"}]}',
      ),
    ).toEqual({ width: 900, length: 1800 })
  })

  it('leaves out what the page is unclear about', () => {
    // Two lists: which one is this product's is not known.
    expect(
      sizesFromBonamiPage(
        '{"related":[{"dimensions":[{"name":"Šířka","value":"90 cm"}]}],"product":{"dimensions":[{"name":"Šířka","value":"240 cm"}]}}',
      ),
    ).toBeNull()
    // A side named twice with two values.
    expect(
      sizesFromBonamiPage(
        '{"dimensions":[{"name":"Hloubka","value":"90 cm"},{"name":"Hloubka","value":"160 cm"},{"name":"Výška","value":"80 cm"}]}',
      ),
    ).toEqual({ height: 800 })
  })

  it('null without dimensions', () => {
    expect(sizesFromBonamiPage('<html><body>Kočka</body></html>')).toBeNull()
    expect(
      sizesFromBonamiPage('{"dimensions":[{"name":"Váha","value":"3 kg"}]}'),
    ).toBeNull()
    expect(sizesFromBonamiPage('{"dimensions":[not json')).toBeNull()
  })
})
