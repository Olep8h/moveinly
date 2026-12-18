import { describe, expect, it } from 'vitest'
import {
  ROUND_IDS,
  checkAnswers,
  nextDuel,
  photoById,
  photosOfRound,
} from '#/domain'
import {
  answersOf,
  canGoOn,
  clearStep,
  currentStep,
  isLastStep,
  nextStep,
  picksOf,
  previousStep,
  startRun,
  startRunAfterFirstRound,
  togglePick,
} from './quizRun'
import type { TasteStyleId } from '#/domain'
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

function pick(state: QuizRunState, id: string): QuizRunState {
  const next = togglePick(state, id)
  if (next === 'too-many') throw new Error('refused')
  return next
}

/** Goes through the nine rounds, picking the photos of these styles, each in as many rounds as said. */
function throughRounds(counts: Partial<Record<TasteStyleId, number>>) {
  let run = startRun(seeded(3))
  const left = { ...counts }
  for (const round of ROUND_IDS) {
    let isAny = false
    for (const photo of photosOfRound(round)) {
      const count = left[photo.style] ?? 0
      if (count === 0) continue
      left[photo.style] = count - 1
      run = pick(run, photo.id)
      isAny = true
    }
    run = nextStep(isAny ? run : clearStep(run), true)
  }
  return run
}

describe('startRun', () => {
  it('gives every round its four photos in a shuffled order, the same for the same random', () => {
    const run = startRun(seeded(7))
    expect(run.step).toBe(0)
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

describe('a round', () => {
  it('adds, removes, and refuses a third pick', () => {
    const [a, b, c] = idsOf('L1')
    let run = pick(startRun(seeded(1)), a)
    expect(picksOf(run)).toEqual([a])
    run = pick(run, b)
    expect(togglePick(run, c)).toBe('too-many')
    run = pick(run, a)
    expect(picksOf(run)).toEqual([b])
  })

  it('ignores a photo of another round', () => {
    const run = startRun(seeded(1))
    expect(togglePick(run, idsOf('L2')[0])).toBe(run)
  })

  it('goes on with a pick, or with none of them when that is said', () => {
    let run = startRun(seeded(1))
    expect(canGoOn(run)).toBe(false)
    expect(nextStep(run)).toBe(run)
    run = nextStep(pick(run, idsOf('L1')[0]))
    expect(currentStep(run)).toEqual({ kind: 'round', round: 'L2', number: 2 })
    run = nextStep(clearStep(pick(run, idsOf('L2')[2])), true)
    expect(currentStep(run)).toMatchObject({ round: 'L3' })
    run = previousStep(previousStep(run))
    expect(picksOf(run)).toEqual([idsOf('L1')[0]])
    expect(run.picks.L2).toEqual([])
    expect(previousStep(run)).toBe(run)
  })
})

describe('after the rounds', () => {
  it('a clear favourite goes straight to the colours, then the materials', () => {
    let run = throughRounds({ boho: 4, rustic: 1 })
    expect(currentStep(run)).toEqual({ kind: 'palettes' })
    run = pick(pick(run, 'warm'), 'colourful')
    expect(togglePick(run, 'dark')).toBe('too-many')
    run = nextStep(run)
    expect(currentStep(run)).toEqual({ kind: 'materials' })
    expect(isLastStep(run)).toBe(true)
    run = pick(pick(pick(run, 'wood'), 'rattan'), 'metal')
    expect(togglePick(run, 'stone')).toBe('too-many')
    expect(nextStep(run)).toBe(run)
    const answers = answersOf(run)
    expect(answers).toMatchObject({
      quizVersion: 2,
      duels: [],
      palettes: ['warm', 'colourful'],
      materials: ['wood', 'rattan', 'metal'],
      adjustments: {},
    })
    expect(checkAnswers(answers)).toEqual(answers)
  })

  it('asks between the first two when they are close: one photo of each, one to pick', () => {
    let run = throughRounds({ boho: 3, rustic: 2 })
    const step = currentStep(run)
    if (step.kind !== 'duel') throw new Error(step.kind)
    expect(step.pair).toEqual(['boho', 'rustic'])
    expect(new Set(step.photoIds.map((id) => photoById(id)?.style))).toEqual(
      new Set(['boho', 'rustic']),
    )
    expect(canGoOn(run)).toBe(false)
    const [left, right] = step.photoIds
    run = pick(pick(run, left), right)
    // A second pick takes the place of the first.
    expect(picksOf(run)).toEqual([right])
  })

  it('answers with exactly the rounds of two that were due', () => {
    let run = throughRounds({ boho: 2, rustic: 2, modern: 2 })
    for (;;) {
      const step = currentStep(run)
      if (step.kind !== 'duel') break
      run = nextStep(pick(run, step.photoIds[0]))
    }
    run = nextStep(clearStep(run), true)
    const answers = answersOf(run)
    expect(answers.duels.length).toBeGreaterThan(0)
    expect(nextDuel(answers.picks, answers.duels)).toBeNull()
    expect(checkAnswers(answers)).toEqual(answers)
  })

  it('forgets a round of two that a changed pick made pointless', () => {
    let run = throughRounds({ boho: 3, rustic: 2 })
    const step = currentStep(run)
    if (step.kind !== 'duel') throw new Error(step.kind)
    run = pick(run, step.photoIds[0])
    // Back to the first round: everything of rustic is taken back on the way.
    while (run.step > 0) {
      run = previousStep(run)
      for (const id of picksOf(run))
        if (photoById(id)?.style === 'rustic') run = pick(run, id)
    }
    expect(answersOf(run).duels).toEqual([])
  })

  it('too few picks to tell a style: no round of two', () => {
    const run = throughRounds({ boho: 1, rustic: 1 })
    expect(currentStep(run)).toEqual({ kind: 'palettes' })
  })
})

describe('a run whose first round was taken on a guide page', () => {
  it('opens on the second round, the first one kept in the order it was shown', () => {
    const first = idsOf('L1')
    const run = startRunAfterFirstRound(seeded(7), [first[3], first[1]])
    expect(currentStep(run)).toMatchObject({ kind: 'round', number: 2 })
    expect(run.order.L1).toEqual(first)
    const back = previousStep(run)
    expect(currentStep(back)).toMatchObject({ kind: 'round', round: 'L1' })
    expect(picksOf(back)).toEqual([first[3], first[1]])
    expect(answersOf(run).picks.L1).toEqual([first[3], first[1]])
  })
})
