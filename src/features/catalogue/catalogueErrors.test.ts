import { describe, expect, it } from 'vitest'
import { canRetry, errorMessageOf } from './catalogueErrors'
import type { CatalogueUnavailableReason } from './remote'

const REASONS: CatalogueUnavailableReason[] = [
  'signed-out',
  'other-user',
  'too-many',
  'invalid',
  'unavailable',
  'not-found',
]

describe('catalogue errors', () => {
  it('says each reason in a short sentence of its own', () => {
    const sentences = REASONS.map(errorMessageOf)
    for (const sentence of sentences) expect(sentence).toMatch(/\.$/)
    expect(new Set(sentences).size).toBe(REASONS.length)
    expect(errorMessageOf('too-many')).toBe(
      'Too many searches in a minute. Try again in a moment.',
    )
    expect(errorMessageOf('not-found')).toBe(
      'This product is no longer in the catalogue.',
    )
  })

  it('offers to try again only where asking again can help', () => {
    expect(REASONS.filter(canRetry)).toEqual(['too-many', 'unavailable'])
  })
})
