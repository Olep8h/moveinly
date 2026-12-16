// The answers of the taste quiz as they travel and are stored: one shape per version. They are what is
// kept; the profile is always worked out from them (`scoreQuiz`).
import { z } from 'zod'
import { MAX_DUELS, nextDuel } from './duels'
import {
  ASKED_MATERIALS,
  MAX_MATERIALS,
  MAX_PALETTES,
  MAX_PICKS,
  ROUND_IDS,
  photoById,
} from './quiz'
import { V1_PHOTOS, V1_ROUND_IDS } from './quizV1'
import { PALETTE_IDS, TASTE_STYLE_IDS } from './styles'
import type { Duel } from './duels'
import type { AskedMaterialId, RoundId } from './quiz'
import type { V1RoundId } from './quizV1'
import type { PaletteId, TasteStyleId } from './styles'

export interface TasteAnswersV1 {
  quizVersion: 1
  picks: Record<V1RoundId, string[]>
}

/** How far a person moved a style in the result: two steps at most each way; 0 is not written. */
export type StyleAdjustment = -2 | -1 | 1 | 2

export interface TasteAnswersV2 {
  quizVersion: 2
  /** None at all for a round: "None of these". */
  picks: Record<RoundId, string[]>
  duels: Duel[]
  palettes: PaletteId[]
  materials: AskedMaterialId[]
  adjustments: Partial<Record<TasteStyleId, StyleAdjustment>>
}

export type TasteAnswers = TasteAnswersV1 | TasteAnswersV2

const photoIds = z.array(z.string().max(100)).max(MAX_PICKS)
const picksOfV1Round = photoIds.min(1)

const v1Schema = z.strictObject({
  quizVersion: z.literal(1),
  picks: z.strictObject(
    Object.fromEntries(
      V1_ROUND_IDS.map((round) => [round, picksOfV1Round]),
    ) as Record<V1RoundId, typeof picksOfV1Round>,
  ),
})

const style = z.enum(TASTE_STYLE_IDS)
const adjustment = z.union([
  z.literal(-2),
  z.literal(-1),
  z.literal(1),
  z.literal(2),
])

const v2Schema = z.strictObject({
  quizVersion: z.literal(2),
  picks: z.strictObject(
    Object.fromEntries(ROUND_IDS.map((round) => [round, photoIds])) as Record<
      RoundId,
      typeof photoIds
    >,
  ),
  duels: z
    .array(z.strictObject({ pair: z.tuple([style, style]), winner: style }))
    .max(MAX_DUELS),
  palettes: z.array(z.enum(PALETTE_IDS)).max(MAX_PALETTES),
  materials: z.array(z.enum(ASKED_MATERIALS)).max(MAX_MATERIALS),
  adjustments: z.partialRecord(style, adjustment),
})

export const tasteAnswersSchema = z.discriminatedUnion('quizVersion', [
  v1Schema,
  v2Schema,
])

const isOnce = (values: readonly string[]) =>
  new Set(values).size === values.length

const V1_PHOTO_IDS: ReadonlySet<string> = new Set(
  V1_PHOTOS.map((photo) => photo.id),
)
const isV1Photo = (id: string) => V1_PHOTO_IDS.has(id)

/** Every round has only its own photos, none twice. */
const arePicksOwn = (picks: Record<string, string[]>) =>
  Object.entries(picks).every(
    ([round, ids]) =>
      isOnce(ids) && ids.every((id) => photoById(id)?.round === round),
  )

/** Exactly the rounds of two the quiz would have asked, each won by one of its two. */
function areDuelsDue(answers: TasteAnswersV2): boolean {
  for (let index = 0; index <= answers.duels.length; index++) {
    const due = nextDuel(answers.picks, answers.duels.slice(0, index))
    const duel = answers.duels.at(index)
    if (due === null || duel === undefined) return due === null && !duel
    if (duel.pair[0] !== due[0] || duel.pair[1] !== due[1]) return false
    if (!duel.pair.includes(duel.winner)) return false
  }
  return true
}

/** The answers when they are a whole quiz of a version the app knows, else null. */
export function checkAnswers(input: unknown): TasteAnswers | null {
  const parsed = tasteAnswersSchema.safeParse(input)
  if (!parsed.success) return null
  const answers: TasteAnswers = parsed.data
  if (!arePicksOwn(answers.picks)) return null
  // A photo's round has the same name in both versions: its version must fit too.
  if (answers.quizVersion === 1)
    return Object.values(answers.picks).flat().every(isV1Photo) ? answers : null
  if (Object.values(answers.picks).flat().some(isV1Photo)) return null
  if (!isOnce(answers.palettes) || !isOnce(answers.materials)) return null
  return areDuelsDue(answers) ? answers : null
}
