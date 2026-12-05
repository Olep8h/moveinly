import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EmptyPicture } from './EmptyPicture'
import { EmptyState } from './EmptyState'

describe('EmptyPicture (A6)', () => {
  it('draws each empty place over the logo’s dimension line, as decoration', () => {
    for (const kind of ['plan', 'list', 'search'] as const) {
      const html = renderToStaticMarkup(<EmptyPicture kind={kind} />)
      expect(html).toMatch(/^<span aria-hidden="true"/)
      expect(html).toContain(`data-empty-picture="${kind}"`)
      expect(html).toMatch(/text-brand/)
    }
  })

  it('comes in once, with transform and opacity only, and not under reduced motion', () => {
    const html = renderToStaticMarkup(<EmptyPicture kind="plan" />)
    expect(html).toMatch(/motion-safe:animate-empty-in/)
    expect(html).toMatch(/motion-safe:animate-empty-extend/)
  })

  it('stands in an empty state in place of an icon', () => {
    const html = renderToStaticMarkup(
      <EmptyState picture="list" text="Nothing on the list yet." />,
    )
    expect(html).toContain('data-empty-picture="list"')
    expect(html).toContain('Nothing on the list yet.')
  })
})
