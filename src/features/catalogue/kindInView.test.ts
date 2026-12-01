import { describe, expect, it } from 'vitest'
import { scrollTopToShow } from './kindInView'

// A sidebar 0-600 px on the screen, scrolled to 0.
const box = { top: 0, bottom: 600 }

describe('the current kind shown within the sidebar', () => {
  it('leaves a link already in view where it is', () => {
    expect(scrollTopToShow(box, 0, { top: 100, bottom: 130 })).toBeNull()
    expect(scrollTopToShow(box, 0, { top: 570, bottom: 600 })).toBeNull()
  })

  it('scrolls down just enough, with a margin, for a link below', () => {
    expect(scrollTopToShow(box, 0, { top: 800, bottom: 830 })).toBe(
      830 - 600 + 16,
    )
    expect(scrollTopToShow(box, 40, { top: 590, bottom: 620 })).toBe(
      40 + 20 + 16,
    )
  })

  it('scrolls up for a link above, never below 0', () => {
    expect(scrollTopToShow(box, 300, { top: -100, bottom: -70 })).toBe(
      300 - 100 - 16,
    )
    expect(scrollTopToShow(box, 10, { top: -5, bottom: 25 })).toBe(0)
  })

  it('does nothing for a sidebar that is not shown', () => {
    expect(
      scrollTopToShow({ top: 0, bottom: 0 }, 0, { top: 0, bottom: 0 }),
    ).toBeNull()
  })
})
