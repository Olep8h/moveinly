import { describe, expect, it } from 'vitest'
import type { CatalogueCardView } from '#/features/catalogue/remote'
import { mergeAnswers } from './roomCandidates'

describe('the answers merged per place', () => {
  const page = (...ids: string[]) =>
    ids.map((id) => ({ id }) as CatalogueCardView)
  const slot = (
    itemId: string,
    sort: 'taste' | 'price-asc',
    state: {
      page?: CatalogueCardView[]
      isPending?: boolean
      isError?: boolean
    },
  ) => ({
    itemId,
    sort,
    page: state.page,
    isPending: state.isPending ?? false,
    isError: state.isError ?? false,
  })
  const ids = (cards: CatalogueCardView[] | undefined) =>
    cards?.map((entry) => entry.id)

  it('keeps the last page of a sort while its new answer loads, so the rows do not flash', () => {
    const previous = new Map([['sofa|taste', page('a', 'b')]])
    const merged = mergeAnswers(
      [
        slot('sofa', 'taste', { isPending: true }),
        slot('sofa', 'price-asc', { page: page('c') }),
      ],
      previous,
    )
    expect(ids(merged.cardsByPlace.get('sofa'))).toEqual(['a', 'b', 'c'])
    expect(merged.failed).toEqual([])
    expect(merged.isAsking).toBe(true)
  })

  it('keeps the last page on a refusal (429), and the place is not failed', () => {
    const previous = new Map([['sofa|taste', page('a')]])
    const merged = mergeAnswers(
      [
        slot('sofa', 'taste', { isError: true }),
        slot('sofa', 'price-asc', { isError: true }),
      ],
      previous,
    )
    expect(ids(merged.cardsByPlace.get('sofa'))).toEqual(['a'])
    expect(merged.failed).toEqual([])
  })

  it('fails a place only when every sort failed with nothing to keep', () => {
    const merged = mergeAnswers(
      [
        slot('sofa', 'taste', { isError: true }),
        slot('sofa', 'price-asc', { isError: true }),
        slot('chair', 'taste', { isError: true }),
        slot('chair', 'price-asc', { page: page('d') }),
      ],
      new Map(),
    )
    expect(merged.failed).toEqual(['sofa'])
    expect(ids(merged.cardsByPlace.get('chair'))).toEqual(['d'])
    expect(merged.cardsByPlace.has('sofa')).toBe(false)
  })

  it('remembers the new pages for the next time', () => {
    const merged = mergeAnswers(
      [slot('sofa', 'taste', { page: page('e') })],
      new Map([['sofa|taste', page('a')]]),
    )
    expect(ids(merged.kept.get('sofa|taste'))).toEqual(['e'])
  })
})
