import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LoadingMark } from './LoadingMark'

describe('LoadingMark (H4)', () => {
  const html = renderToStaticMarkup(<LoadingMark />)

  it('is the brand’s symbol, decorative (the LoadingState around it says what loads)', () => {
    expect(html).toMatch(/^<div aria-hidden="true"/)
    expect(html).toMatch(/<svg[^>]*viewBox/)
  })

  it('breathes only for those who want motion, as a loading indicator may while the wait goes on', () => {
    expect(html).toMatch(/motion-safe:animate-\[loading-mark/)
    expect(html).not.toMatch(/(?<!motion-safe:)animate-\[/)
  })
})
