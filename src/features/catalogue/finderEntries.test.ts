import { describe, expect, it } from 'vitest'
import { finderEntries, rowCount } from './finderEntries'
import type { CatalogueCardView } from './remote'

const card = (id: string) => ({ id }) as CatalogueCardView

describe('finder entries', () => {
  const list = {
    groups: [
      { status: 'fits' as const, cards: [card('a'), card('b')] },
      { status: 'unknown' as const, cards: [card('c')] },
    ],
    notFitting: [card('d')],
  }

  it('lays the groups out as headings and rows, then the switch', () => {
    const entries = finderEntries(list, list.notFitting, false)
    expect(entries.map((entry) => entry.type)).toEqual([
      'heading',
      'row',
      'row',
      'heading',
      'row',
      'toggle',
    ])
    expect(rowCount(entries)).toBe(3)
  })

  it('puts what does not fit after the switch, counting rows on', () => {
    const entries = finderEntries(list, list.notFitting, true)
    expect(entries.slice(-2)).toEqual([
      { type: 'heading', status: 'no', count: 1 },
      { type: 'row', card: card('d'), status: 'no', index: 3 },
    ])
  })
})
