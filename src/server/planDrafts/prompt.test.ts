import { describe, expect, it } from 'vitest'
import { DRAFT_WARNING_CODES } from '#/domain'
import { draftPrompt, tileCaption, wholeCaption } from './prompt'
import { messageBody } from './messageBody'
import { readDraftRequest } from './request'
import { requestBody } from './fixtures/request'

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

describe('the language of the notes', () => {
  it('asks for the warnings in the language of the request', () => {
    expect(draftPrompt(2000, 1500)).toContain(
      "Write every warning's text in English.",
    )
    expect(draftPrompt(2000, 1500, 'cs')).toContain(
      "Write every warning's text in Czech.",
    )
  })

  it('goes into the message after the pictures', () => {
    const input = readDraftRequest({ ...requestBody(), locale: 'cs' })
    if (!input) throw new Error('request refused')
    const content = messageBody(input).messages[0].content
    const last = content.at(-1)
    expect(last?.type).toBe('text')
    expect(String(last?.text)).toContain("Write every warning's text in Czech.")
    expect(content.filter((block) => block.type === 'image')).toHaveLength(5)
  })
})

describe('what the prompt asks of rooms and doors', () => {
  it('asks for room ids, names without the brochure’s numbers and each door’s direction', () => {
    const text = draftPrompt(2000, 1500)
    expect(text).toContain('short id ("r1", "r2"...)')
    expect(text).toContain("without the brochure's room number")
    for (const field of ['leaves', 'opensInto', 'hingeEnd'])
      expect(text).toContain(field)
    expect(text).toContain('"sliding"')
    expect(text).toContain('"outside"')
  })
})
