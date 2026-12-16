// The taste profile worked out from the answers of the quiz (specs: "Scoring" of the first version,
// "Mechanic" of the second).
import { isStyleTold, rankStyles } from './duels'
import { QUIZ_PHOTOS } from './quizPhotos'
import { V1_PHOTOS } from './quizV1'
import { MATERIAL_IDS, PALETTE_IDS, STYLE_IDS, TASTE_STYLE_IDS } from './styles'
import type { TasteAnswers, TasteAnswersV1, TasteAnswersV2 } from './answers'
import type { QuizPhoto } from './quizPhoto'
import type { MaterialId, PaletteId, StyleId, TasteStyleId } from './styles'

/** Scores from 0 to 1: how often a tag was picked out of how often it was shown. */
export interface TasteProfile {
  quizVersion: number
  /** `modern` is asked about since version 2: a profile of version 1 has none. */
  styles: Record<StyleId, number> & { modern?: number }
  /** The styles from the first to the last, for equal scores (version 2). */
  ranking?: TasteStyleId[]
  palettes: Record<PaletteId, number>
  materials: Partial<Record<MaterialId, number>>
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

/** How often the photos' colours and materials were picked out of how often they were shown. */
function tagsOf(photos: readonly QuizPhoto[], picked: ReadonlySet<string>) {
  const palettes = tallyOf(PALETTE_IDS)
  const materials = tallyOf(MATERIAL_IDS)
  for (const photo of photos) {
    const isPicked = picked.has(photo.id)
    add(palettes[photo.palette], 1, isPicked)
    for (const material of photo.materials)
      add(materials[material], 1, isPicked)
  }
  return {
    palettes: Object.fromEntries(
      PALETTE_IDS.map((id) => [id, ratio(palettes[id])]),
    ) as Record<PaletteId, number>,
    materials: Object.fromEntries(
      MATERIAL_IDS.filter(
        (id) => materials[id].shown >= MIN_MATERIAL_SHOWN,
      ).map((id) => [id, ratio(materials[id])]),
    ) as Partial<Record<MaterialId, number>>,
  }
}

function scoreV1(answers: TasteAnswersV1): TasteProfile {
  const picked = new Set(Object.values(answers.picks).flat())
  const styles = tallyOf(TASTE_STYLE_IDS)
  for (const photo of V1_PHOTOS) {
    const isPicked = picked.has(photo.id)
    add(styles[photo.style], 1, isPicked)
    if (photo.secondStyle) add(styles[photo.secondStyle], 0.5, isPicked)
  }
  return {
    quizVersion: 1,
    styles: Object.fromEntries(
      STYLE_IDS.map((id) => [id, ratio(styles[id])]),
    ) as Record<StyleId, number>,
    ...tagsOf(V1_PHOTOS, picked),
  }
}

/** What the photos suggest of colours and materials counts half as much as what was picked itself. */
const SUGGESTED = 0.5

/** One step of "More" or "Less" in the result. */
export const ADJUSTMENT_STEP = 0.25

const clamp = (value: number) => Math.min(1, Math.max(0, value))

function scoreV2(answers: TasteAnswersV2): TasteProfile {
  const isTold = isStyleTold(answers.picks)
  const ranked = rankStyles(answers.picks, answers.duels)
    .map(({ style, score }, place) => ({
      style,
      place,
      score: clamp(
        (isTold ? score : 0) +
          (answers.adjustments[style] ?? 0) * ADJUSTMENT_STEP,
      ),
    }))
    // Corrected scores that end equal keep the places they had.
    .sort((a, b) =>
      Math.abs(a.score - b.score) > 1e-9
        ? b.score - a.score
        : a.place - b.place,
    )
  const tags = tagsOf(QUIZ_PHOTOS, new Set(Object.values(answers.picks).flat()))
  const direct = <T extends string>(
    suggested: Partial<Record<T, number>>,
    picked: readonly T[],
  ) => ({
    ...Object.fromEntries(
      Object.entries<number | undefined>(suggested).map(([id, value]) => [
        id,
        (value ?? 0) * SUGGESTED,
      ]),
    ),
    ...Object.fromEntries(picked.map((id) => [id, 1])),
  })
  return {
    quizVersion: 2,
    styles: Object.fromEntries(
      ranked.map(({ style, score }) => [style, score]),
    ) as TasteProfile['styles'],
    ranking: ranked.map(({ style }) => style),
    palettes: direct<PaletteId>(tags.palettes, answers.palettes) as Record<
      PaletteId,
      number
    >,
    materials: direct<MaterialId>(tags.materials, answers.materials),
  }
}

export function scoreQuiz(answers: TasteAnswers): TasteProfile {
  return answers.quizVersion === 1 ? scoreV1(answers) : scoreV2(answers)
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

/**
 * The first two styles that were picked at all, and a third when it scores at least half of the
 * first; none when the quiz could not tell a style.
 */
export function leadingStyles(profile: TasteProfile): TasteStyleId[] {
  // Not in the record's own order: a stored profile (jsonb) does not keep the order of its keys.
  const order = profile.ranking ?? TASTE_STYLE_IDS
  const ordered = topOf<TasteStyleId>(
    Object.fromEntries(
      order.map((id) => [id, profile.styles[id] ?? 0]),
    ) as Record<TasteStyleId, number>,
    3,
  ).filter((id) => (profile.styles[id] ?? 0) > 0)
  if (ordered.length < 3) return ordered
  const [first, , third] = ordered
  return (profile.styles[third] ?? 0) >= (profile.styles[first] ?? 0) / 2
    ? ordered
    : ordered.slice(0, 2)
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

/**
 * The colours and materials the result names. Version 2 asks for them, so only what the person
 * picked is named: what the photos suggest counts in the sort, and read as a choice it is wrong
 * (owner, 2026-12-16). Version 1 asked only for photos: there they are all there is.
 */
export const resultPalettes = (
  answers: TasteAnswers,
  profile: TasteProfile,
): PaletteId[] =>
  answers.quizVersion === 1
    ? topPalettes(profile, 2)
    : PALETTE_IDS.filter((id) => answers.palettes.includes(id))

export const resultMaterials = (
  answers: TasteAnswers,
  profile: TasteProfile,
): MaterialId[] => {
  if (answers.quizVersion === 1) return topMaterials(profile, 3)
  const picked: readonly MaterialId[] = answers.materials
  return MATERIAL_IDS.filter((id) => picked.includes(id))
}
