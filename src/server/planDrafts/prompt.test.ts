import { describe, expect, it } from 'vitest'
import { DRAFT_WARNING_CODES } from '#/domain'
import { draftPrompt, tileCaption, wholeCaption } from './prompt'

describe('draftPrompt', () => {
  it('names the picture’s size, the tiles and every warning code', () => {
    const text = draftPrompt(2000, 1500)
    expect(text).toContain('(2000 × 1500)')
    expect(text).toContain('Picture 1 is the whole sheet.')
    for (const code of DRAFT_WARNING_CODES) expect(text).toContain(`"${code}"`)
    expect(text).toContain('"scale-doubt" (the sheet\'s numbers disagree')
  })

  it('places each picture as the measurement did', () => {
    expect(wholeCaption(2000, 1500)).toBe(
      'Picture 1: the whole sheet, 2000 × 1500 px.',
    )
    expect(
      tileCaption(
        1,
        'top-right',
        { x: 900, y: 0, width: 1100, height: 825 },
        2.3417,
      ),
    ).toBe(
      'Picture 3: the top-right quarter, from x 900, y 0, 1100 × 825 px of picture 1, shown 2.34 times larger.',
    )
  })
})
