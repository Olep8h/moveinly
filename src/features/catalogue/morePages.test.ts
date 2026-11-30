import { describe, expect, it } from 'vitest'
import { AUTO_PAGES, mayFetchMore } from './morePages'

const normal = {
  hasNextPage: true,
  isFetchingNextPage: false,
  isFetchNextPageError: false,
  pages: 1,
}

describe('may the next page be asked for', () => {
  it('yes, normally, however it was asked', () => {
    expect(mayFetchMore({ ...normal, asked: 'fill' })).toBe(true)
    expect(mayFetchMore({ ...normal, asked: 'near-end' })).toBe(true)
    expect(mayFetchMore({ ...normal, asked: 'person' })).toBe(true)
  })

  it('no when there is no next page, or it is on its way', () => {
    expect(
      mayFetchMore({ ...normal, hasNextPage: false, asked: 'person' }),
    ).toBe(false)
    expect(
      mayFetchMore({ ...normal, isFetchingNextPage: true, asked: 'person' }),
    ).toBe(false)
  })

  it('no after a failed next page, until the person asks', () => {
    const failed = { ...normal, isFetchNextPageError: true }
    expect(mayFetchMore({ ...failed, asked: 'fill' })).toBe(false)
    expect(mayFetchMore({ ...failed, asked: 'near-end' })).toBe(false)
    expect(mayFetchMore({ ...failed, asked: 'person' })).toBe(true)
  })

  it('fills a short list with at most five pages of one result', () => {
    expect(AUTO_PAGES).toBe(5)
    expect(mayFetchMore({ ...normal, pages: 4, asked: 'fill' })).toBe(true)
    expect(mayFetchMore({ ...normal, pages: 5, asked: 'fill' })).toBe(false)
    // Scrolling down a long list is not filling it.
    expect(mayFetchMore({ ...normal, pages: 9, asked: 'near-end' })).toBe(true)
    expect(mayFetchMore({ ...normal, pages: 9, asked: 'person' })).toBe(true)
  })
})
