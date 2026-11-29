import { describe, expect, it } from 'vitest'
import { RULES } from '../kinds'
import { KIND_NOUN, promptsFor } from './stylePrompts'

describe('promptsFor', () => {
  it('four phrasings with the style and the kind', () => {
    expect(promptsFor('japandi', 'sofa')).toContain('a Japandi style sofa')
    expect(promptsFor('mid-century', 'sofa_corner')).toContain(
      'a corner sofa in a mid-century modern interior',
    )
    expect(promptsFor('boho', 'rug')).toHaveLength(4)
  })

  it('every kind a shop rule names has a noun', () => {
    for (const rules of Object.values(RULES))
      for (const rule of rules)
        if (rule.kind !== null) expect(KIND_NOUN[rule.kind]).toBeTruthy()
  })
})
