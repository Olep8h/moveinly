import { describe, expect, it } from 'vitest'
import { nextAnnounced, searchMark } from './resultsAnnouncement'

const SILENT = { mark: null, text: '' }

describe('searchMark', () => {
  it('names the result on screen and how many of its pages are loaded', () => {
    expect(searchMark('a', 1)).not.toBe(searchMark('b', 1))
    expect(searchMark('a', 1)).not.toBe(searchMark('a', 2))
    expect(searchMark('a', 2)).toBe(searchMark('a', 2))
  })
})

describe('nextAnnounced', () => {
  const first = nextAnnounced(SILENT, searchMark('a', 1), 'Products: 5. Fit: 3')

  it('says the counts of a new result', () => {
    expect(first).toEqual({
      mark: searchMark('a', 1),
      text: 'Products: 5. Fit: 3',
    })
  })

  it('stays silent when only the statuses moved with the plan (a drag ended, an edit)', () => {
    expect(
      nextAnnounced(first, searchMark('a', 1), 'Products: 5. Fit: 2'),
    ).toBe(first)
  })

  it('speaks again when more were loaded, or another filter or order brought a new result', () => {
    expect(
      nextAnnounced(first, searchMark('a', 2), 'Products: 9. Fit: 6').text,
    ).toBe('Products: 9. Fit: 6')
    expect(
      nextAnnounced(first, searchMark('b', 1), 'Products: 2. Fit: 2').text,
    ).toBe('Products: 2. Fit: 2')
  })

  it('empty when no list is on show, and speaks when one comes back', () => {
    const hidden = nextAnnounced(first, null, 'ignored')
    expect(hidden).toEqual(SILENT)
    expect(nextAnnounced(hidden, null, 'ignored')).toBe(hidden)
    expect(nextAnnounced(hidden, searchMark('a', 1), 'Products: 5').text).toBe(
      'Products: 5',
    )
  })
})
