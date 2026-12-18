import { describe, expect, it } from 'vitest'
import { photosOfRound } from '#/domain'
import {
  FIRST_ROUND,
  firstRoundPhotoIds,
  firstRoundPicksOf,
  firstRoundSearch,
  toggleFirstRoundPick,
} from './firstRound'

const ids = photosOfRound(FIRST_ROUND).map((photo) => photo.id)
const otherRound = photosOfRound('L2')[0].id

describe('the first round taken on a guide page', () => {
  it('is the quiz’s first round, in the quiz’s own order', () => {
    expect(FIRST_ROUND).toBe('L1')
    expect(firstRoundPhotoIds()).toEqual(ids)
    expect(ids).toHaveLength(4)
  })

  it('reads one or two photos of that round from the address', () => {
    expect(firstRoundPicksOf(ids[2])).toEqual([ids[2]])
    expect(firstRoundPicksOf(`${ids[0]},${ids[3]}`)).toEqual([ids[0], ids[3]])
  })

  it('takes nothing that is not one or two different photos of that round', () => {
    for (const wrong of [
      undefined,
      null,
      42,
      '',
      ',',
      `${ids[0]},${ids[0]}`,
      `${ids[0]},${ids[1]},${ids[2]}`,
      otherRound,
      `${ids[0]},${otherRound}`,
      'unknown',
      [ids[0]],
    ])
      expect(firstRoundPicksOf(wrong)).toBeNull()
  })

  it('writes the picks into the address of the quiz, and nothing when none is picked', () => {
    expect(firstRoundSearch([ids[1], ids[0]])).toEqual({
      first: `${ids[1]},${ids[0]}`,
    })
    expect(firstRoundSearch([])).toEqual({})
    expect(firstRoundPicksOf(firstRoundSearch([ids[1], ids[0]]).first)).toEqual(
      [ids[1], ids[0]],
    )
  })
})

describe('picking on the guide page', () => {
  it('adds a photo, takes it back, and refuses a third', () => {
    const one = toggleFirstRoundPick([], ids[0])
    expect(one).toEqual([ids[0]])
    expect(toggleFirstRoundPick([ids[0], ids[1]], ids[0])).toEqual([ids[1]])
    expect(toggleFirstRoundPick([ids[0], ids[1]], ids[2])).toBe('too-many')
    expect(toggleFirstRoundPick([ids[0]], otherRound)).toEqual([ids[0]])
  })
})
