import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { StruckText } from './StruckText'

/** The drawn line (the text's own `aria-hidden` child). */
function lineOf(html: string): string {
  return /<span aria-hidden="true"[^>]*>/.exec(html)?.[0] ?? ''
}

describe('StruckText', () => {
  it('draws the line by growing it from the left, on the tokens (A5)', () => {
    const line = lineOf(renderToStaticMarkup(<StruckText text="Sofa" struck />))
    expect(line).toMatch(/origin-left/)
    expect(line).toMatch(/transition-transform/)
    expect(line).toMatch(/duration-\(--duration-slow\)/)
    expect(line).toMatch(/scale-x-100/)
  })

  it('has no line, only its place, while not struck', () => {
    const html = renderToStaticMarkup(<StruckText text="Sofa" struck={false} />)
    expect(lineOf(html)).toMatch(/scale-x-0/)
    expect(html).not.toMatch(/line-through/)
  })

  it('keeps the text as it is for everyone (the line is decoration)', () => {
    const html = renderToStaticMarkup(<StruckText text="Sofa Lund" struck />)
    expect(html).toContain('Sofa Lund')
    expect(lineOf(html)).not.toBe('')
  })
})
