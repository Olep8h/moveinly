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

  it('null without dimensions', () => {
    expect(sizesFromBonamiPage('<html><body>Kočka</body></html>')).toBeNull()
    expect(
      sizesFromBonamiPage('{"dimensions":[{"name":"Váha","value":"3 kg"}]}'),
    ).toBeNull()
    expect(sizesFromBonamiPage('{"dimensions":[not json')).toBeNull()
  })
})
