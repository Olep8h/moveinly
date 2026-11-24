// Answers of the taste quiz and the profile worked out from them (spec: "Scoring").
import { z } from 'zod'
import { QUIZ_PHOTOS, ROUND_IDS, photoById } from './quiz'
import type { QuizPhoto, RoundId } from './quiz'
import { MATERIAL_IDS, PALETTE_IDS, STYLE_IDS } from './styles'
import type { MaterialId, PaletteId, StyleId } from './styles'

export interface TasteAnswers {
  quizVersion: 1
  picks: Record<RoundId, string[]>
}

/** Scores from 0 to 1: how often a tag was picked out of how often it was shown. */
export interface TasteProfile {
  quizVersion: number
  styles: Record<StyleId, number>
  palettes: Record<PaletteId, number>
  materials: Partial<Record<MaterialId, number>>
}

const picksOfRound = z.array(z.string().max(100)).min(1).max(2)

export const tasteAnswersSchema = z.strictObject({
  quizVersion: z.literal(1),
  picks: z.strictObject(
    Object.fromEntries(
      ROUND_IDS.map((round) => [round, picksOfRound]),
    ) as Record<RoundId, typeof picksOfRound>,
  ),
})

/** The answers when they are a whole quiz: every round has one or two of its own photos, none twice. */
export function checkAnswers(input: unknown): TasteAnswers | null {
  const parsed = tasteAnswersSchema.safeParse(input)
  if (!parsed.success) return null
  for (const round of ROUND_IDS) {
    const picks = parsed.data.picks[round]
    if (new Set(picks).size !== picks.length) return null
    if (!picks.every((id) => photoById(id)?.round === round)) return null
  }
  return parsed.data
}

/** A material shown fewer times than this says nothing about the person. */
const MIN_MATERIAL_SHOWN = 2

interface Tally {
  shown: number
  picked: number
}

function tallyOf<T extends string>(ids: readonly T[]): Record<T, Tally> {
  return Object.fromEntries(
    ids.map((id) => [id, { shown: 0, picked: 0 }]),
  ) as Record<T, Tally>
}

function add(tally: Tally, weight: number, isPicked: boolean) {
  tally.shown += weight
  if (isPicked) tally.picked += weight
}

function ratio({ shown, picked }: Tally): number {
  return shown === 0 ? 0 : picked / shown
}

export function scoreQuiz(answers: TasteAnswers): TasteProfile {
  const picked = new Set(Object.values(answers.picks).flat())
  const styles = tallyOf(STYLE_IDS)
  const palettes = tallyOf(PALETTE_IDS)
  const materials = tallyOf(MATERIAL_IDS)

  QUIZ_PHOTOS.forEach((photo: QuizPhoto) => {
    const isPicked = picked.has(photo.id)
    add(styles[photo.style], 1, isPicked)
    if (photo.secondStyle) add(styles[photo.secondStyle], 0.5, isPicked)
    add(palettes[photo.palette], 1, isPicked)
    for (const material of photo.materials)
      add(materials[material], 1, isPicked)
  })

  return {
    quizVersion: answers.quizVersion,
    styles: Object.fromEntries(
      STYLE_IDS.map((id) => [id, ratio(styles[id])]),
    ) as Record<StyleId, number>,
    palettes: Object.fromEntries(
      PALETTE_IDS.map((id) => [id, ratio(palettes[id])]),
    ) as Record<PaletteId, number>,
    materials: Object.fromEntries(
      MATERIAL_IDS.filter(
        (id) => materials[id].shown >= MIN_MATERIAL_SHOWN,
      ).map((id) => [id, ratio(materials[id])]),
    ),
  }
}

/** The keys with the highest scores, highest first; ties keep the order of the record. */
export function topOf<T extends string>(
  scores: Partial<Record<T, number>>,
  count: number,
): T[] {
  return (Object.entries(scores) as [T, number][])
    .map(([key, score], index) => ({ key, score, index }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, count)
    .map(({ key }) => key)
}

/** The first two styles always; a third when it scores at least half of the first. */
export function leadingStyles(profile: TasteProfile): StyleId[] {
  // Built in `STYLE_IDS` order: a stored profile (jsonb) does not keep the order of its keys.
  const ordered = topOf<StyleId>(
    Object.fromEntries(STYLE_IDS.map((id) => [id, profile.styles[id]])),
    3,
  )
  const [first, second, third] = ordered
  const leading = [first, second]
  if (profile.styles[third] >= profile.styles[first] / 2) leading.push(third)
  return leading
}

/** The highest of `ids` that were picked at all, ties in the order of `ids` (never of the record: jsonb reorders keys). */
function topPicked<T extends string>(
  ids: readonly T[],
  scores: Partial<Record<T, number>>,
  count: number,
): T[] {
  const picked: Partial<Record<T, number>> = {}
  for (const id of ids) {
    const score = scores[id] ?? 0
    if (score > 0) picked[id] = score
  }
  return topOf(picked, count)
}

export const topPalettes = (profile: TasteProfile, count: number) =>
  topPicked(PALETTE_IDS, profile.palettes, count)

export const topMaterials = (profile: TasteProfile, count: number) =>
  topPicked(MATERIAL_IDS, profile.materials, count)
