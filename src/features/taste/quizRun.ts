// One attempt at the taste quiz: which step is shown and what was picked so far. Nine rounds of four
// photos, up to two rounds of two while the first two styles are close, then colours and materials.
// The photos of a round are shown in a shuffled order (shuffled once, so a photo's place in the grid
// does not sway the choice). Pure, and nothing here is stored.
import {
  ASKED_MATERIALS,
  MAX_DUELS,
  MAX_MATERIALS,
  MAX_PALETTES,
  MAX_PICKS,
  PALETTE_IDS,
  QUIZ_VERSION,
  ROUND_IDS,
  duelPhotos,
  nextDuel,
  photoById,
  photosOfRound,
} from '#/domain'
import type {
  AskedMaterialId,
  Duel,
  DuelPair,
  PaletteId,
  RoundId,
  TasteAnswersV2,
} from '#/domain'

export interface QuizRunState {
  /** Index into `stepsOf`. */
  step: number
  picks: Record<RoundId, string[]>
  order: Record<RoundId, string[]>
  /** Answered rounds of two; `duelsOf` gives those that still hold. */
  duels: Duel[]
  /** Whether the first of a pair stands on the right, per round of two. */
  isSwapped: boolean[]
  palettes: PaletteId[]
  materials: AskedMaterialId[]
}

export type QuizStep =
  | { kind: 'round'; round: RoundId; number: number }
  | { kind: 'duel'; index: number; pair: DuelPair; photoIds: string[] }
  | { kind: 'palettes' }
  | { kind: 'materials' }

function byRound<T>(make: (round: RoundId) => T): Record<RoundId, T> {
  return Object.fromEntries(
    ROUND_IDS.map((round) => [round, make(round)]),
  ) as Record<RoundId, T>
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function startRun(random: () => number): QuizRunState {
  return {
    step: 0,
    picks: byRound(() => []),
    order: byRound((round) =>
      shuffled(
        photosOfRound(round).map((photo) => photo.id),
        random,
      ),
    ),
    duels: [],
    isSwapped: Array.from({ length: MAX_DUELS }, () => random() < 0.5),
    palettes: [],
    materials: [],
  }
}

/**
 * A run whose first round was answered on a guide page (`firstRound.ts`): it opens on the second
 * round, the first shown in the order the page showed it, so "Back" finds it as it was.
 */
export function startRunAfterFirstRound(
  random: () => number,
  picks: readonly string[],
): QuizRunState {
  const run = startRun(random)
  const [first] = ROUND_IDS
  return {
    ...run,
    step: 1,
    picks: { ...run.picks, [first]: [...picks] },
    order: {
      ...run.order,
      [first]: photosOfRound(first).map((photo) => photo.id),
    },
  }
}

/** The rounds of two asked by the picks as they are now: the answered ones that hold, and the next one due. */
function duelsOf(state: QuizRunState): { held: Duel[]; due: DuelPair | null } {
  const held: Duel[] = []
  for (;;) {
    const due = nextDuel(state.picks, held)
    const answered = state.duels.at(held.length)
    if (due === null || answered === undefined) return { held, due }
    // A pick changed since: another pair is asked about now.
    if (answered.pair[0] !== due[0] || answered.pair[1] !== due[1])
      return { held, due }
    held.push(answered)
  }
}

export function stepsOf(state: QuizRunState): QuizStep[] {
  const { held, due } = duelsOf(state)
  const pairs = [...held.map((duel) => duel.pair), ...(due ? [due] : [])]
  return [
    ...ROUND_IDS.map((round, index): QuizStep => ({
      kind: 'round',
      round,
      number: index + 1,
    })),
    ...pairs.map((pair, index): QuizStep => {
      const ids = duelPhotos(pair, held.slice(0, index)).map(({ id }) => id)
      return {
        kind: 'duel',
        index,
        pair,
        photoIds: state.isSwapped[index] ? ids.reverse() : ids,
      }
    }),
    { kind: 'palettes' },
    { kind: 'materials' },
  ]
}

export function currentStep(state: QuizRunState): QuizStep {
  const steps = stepsOf(state)
  return steps[Math.min(state.step, steps.length - 1)]
}

/** What is picked in the step shown: photo ids, palettes or materials. */
export function picksOf(state: QuizRunState): readonly string[] {
  const step = currentStep(state)
  if (step.kind === 'round') return state.picks[step.round]
  if (step.kind === 'palettes') return state.palettes
  if (step.kind === 'materials') return state.materials
  const winner = duelsOf(state).held.at(step.index)?.winner
  return step.photoIds.filter((id) => photoById(id)?.style === winner)
}

/** The list with the choice added or taken back; null when it is full. */
function toggled<T>(list: readonly T[], id: T, max: number): T[] | null {
  if (list.includes(id)) return list.filter((each) => each !== id)
  return list.length >= max ? null : [...list, id]
}

/** Picks a photo, a palette or a material, or takes it back. One over the most is refused; a round of two keeps the last. */
export function togglePick(
  state: QuizRunState,
  id: string,
): QuizRunState | 'too-many' {
  const step = currentStep(state)
  if (step.kind === 'round') {
    if (!state.order[step.round].includes(id)) return state
    const picks = toggled(state.picks[step.round], id, MAX_PICKS)
    if (picks === null) return 'too-many'
    return { ...state, picks: { ...state.picks, [step.round]: picks } }
  }
  if (step.kind === 'duel') {
    const winner = photoById(id)?.style
    if (!step.photoIds.includes(id) || winner === undefined) return state
    const before = duelsOf(state).held.slice(0, step.index)
    return { ...state, duels: [...before, { pair: step.pair, winner }] }
  }
  if (step.kind === 'palettes') {
    const palette = PALETTE_IDS.find((each) => each === id)
    if (!palette) return state
    const palettes = toggled(state.palettes, palette, MAX_PALETTES)
    return palettes === null ? 'too-many' : { ...state, palettes }
  }
  const material = ASKED_MATERIALS.find((each) => each === id)
  if (!material) return state
  const materials = toggled(state.materials, material, MAX_MATERIALS)
  return materials === null ? 'too-many' : { ...state, materials }
}

/** "None of these", "No preference": nothing is picked in this step. A round of two has no such answer. */
export function clearStep(state: QuizRunState): QuizRunState {
  const step = currentStep(state)
  if (step.kind === 'round')
    return { ...state, picks: { ...state.picks, [step.round]: [] } }
  if (step.kind === 'palettes') return { ...state, palettes: [] }
  if (step.kind === 'materials') return { ...state, materials: [] }
  return state
}

export const canGoOn = (state: QuizRunState): boolean =>
  picksOf(state).length > 0

export const isLastStep = (state: QuizRunState): boolean =>
  currentStep(state).kind === 'materials'

/** The next step, once something is picked here, or at once when the person said "none" (`isNone`). */
export function nextStep(state: QuizRunState, isNone = false): QuizRunState {
  if ((!isNone && !canGoOn(state)) || isLastStep(state)) return state
  return { ...state, step: state.step + 1 }
}

export function previousStep(state: QuizRunState): QuizRunState {
  if (state.step === 0) return state
  return { ...state, step: state.step - 1 }
}

export function answersOf(state: QuizRunState): TasteAnswersV2 {
  return {
    quizVersion: QUIZ_VERSION,
    picks: state.picks,
    duels: duelsOf(state).held,
    palettes: state.palettes,
    materials: state.materials,
    adjustments: {},
  }
}
