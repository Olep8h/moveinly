import { describe, expect, it } from 'vitest'
import { toastText } from './toastText'

describe('the message after a draft is put on the plan', () => {
  const toast = {
    kind: 'draft-added',
    historyStep: 1,
    rooms: 5,
    doors: 4,
    windows: 3,
  } as const

  it('sends to the walls where they can be changed', () => {
    expect(toastText(toast)).toBe(
      'Draft added: rooms 5, doors 4, windows 3. Next: check the walls against the picture.',
    )
  })
  it('says on a phone that walls are changed on a computer or tablet', () => {
    expect(toastText(toast, true)).toBe(
      'Draft added: rooms 5, doors 4, windows 3. Walls can be changed on a computer or tablet.',
    )
  })
})
