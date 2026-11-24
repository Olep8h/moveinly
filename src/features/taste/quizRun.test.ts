import { describe, expect, it } from 'vitest'
import { ROUND_IDS, checkAnswers, photosOfRound } from '#/domain'
import {
  answersOf,
  canGoOn,
  isLastRound,
  nextRound,
  previousRound,
  startRun,
  togglePick,
} from './quizRun'
import type { QuizRunState } from './quizRun'

/** A repeatable stand-in for Math.random. */
function seeded(seed: number) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return (value - 1) / 2147483646
  }
}

function idsOf(round: (typeof ROUND_IDS)[number]) {
  return photosOfRound(round).map((photo) => photo.id)
}

function pick(state: QuizRunState, photoId: string): QuizRunState {
  const next = togglePick(state, photoId)
  if (next === 'too-many') throw new Error('refused')
  return next
}

describe('startRun', () => {
  it('gives every round its four photos in a shuffled order, the same for the same random', () => {
    const run = startRun(seeded(7))
    expect(run.round).toBe(0)
    for (const round of ROUND_IDS) {
      expect([...run.order[round]].sort()).toEqual([...idsOf(round)].sort())
      expect(run.picks[round]).toEqual([])
    }
    expect(startRun(seeded(7)).order).toEqual(run.order)
    const orders = [1, 2, 3, 4, 5].map((seed) =>
      startRun(seeded(seed)).order.L1.join(),
    )
    expect(new Set(orders).size).toBeGreaterThan(1)
  })
})

describe('togglePick', () => {
  it('adds, removes, and refuses a third pick', () => {
    const [a, b, c] = idsOf('L1')
    let run = pick(startRun(seeded(1)), a)
    expect(run.picks.L1).toEqual([a])
    run = pick(run, b)
    expect(togglePick(run, c)).toBe('too-many')
    run = pick(run, a)
    expect(run.picks.L1).toEqual([b])
  })

  it('ignores a photo of another round', () => {
    const run = startRun(seeded(1))
    expect(togglePick(run, idsOf('L2')[0])).toBe(run)
  })
})

describe('moving between rounds', () => {
  it('goes on only with a pick, and keeps the picks of both rounds when going back', () => {
    let run = startRun(seeded(1))
    expect(canGoOn(run)).toBe(false)
    expect(nextRound(run)).toBe(run)
    run = nextRound(pick(run, idsOf('L1')[0]))
    expect(run.round).toBe(1)
    run = pick(run, idsOf('L2')[2])
    run = previousRound(run)
    expect(run.round).toBe(0)
    expect(run.picks.L1).toEqual([idsOf('L1')[0]])
    expect(run.picks.L2).toEqual([idsOf('L2')[2]])
    expect(previousRound(run)).toBe(run)
  })

  it('gives answers that pass the check after eight rounds', () => {
    let run = startRun(seeded(3))
    ROUND_IDS.forEach((round, index) => {
      expect(isLastRound(run)).toBe(index === ROUND_IDS.length - 1)
      run = pick(run, run.order[round][0])
      if (!isLastRound(run)) run = nextRound(run)
    })
    expect(run.round).toBe(ROUND_IDS.length - 1)
    expect(nextRound(run)).toBe(run)
    expect(checkAnswers(answersOf(run))).toEqual(answersOf(run))
  })
})
