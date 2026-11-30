import { afterEach, describe, expect, it } from 'vitest'
import {
  FIRST_CARDS_MARK,
  OPEN_TO_FIRST_CARDS,
  markCatalogueOpen,
  markFirstCards,
} from './timing'

const measures = () => performance.getEntriesByName(OPEN_TO_FIRST_CARDS)

describe('the panel timing', () => {
  afterEach(() => {
    performance.clearMarks()
    performance.clearMeasures()
  })

  it('measures from opening to the first rows, once per opening', () => {
    markCatalogueOpen()
    markFirstCards()
    markFirstCards()
    expect(measures()).toHaveLength(1)
    expect(measures()[0].duration).toBeGreaterThanOrEqual(0)
  })

  it('marks no first rows without an opening', () => {
    markFirstCards()
    expect(performance.getEntriesByName(FIRST_CARDS_MARK)).toHaveLength(0)
  })
})
