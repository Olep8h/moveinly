// The quiz's first round, taken on a guide page (`/cs/navrh-interieru-online`) and carried to
// `/style` in its address (`?first=<id>,<id>`): nothing is stored in the browser for it. Pure.
import { MAX_PICKS, ROUND_IDS, photosOfRound } from '#/domain'

export const FIRST_ROUND = ROUND_IDS[0]

/** The first round's photos in the quiz's own order: a prerendered page cannot shuffle them. */
export const firstRoundPhotoIds = (): string[] =>
  photosOfRound(FIRST_ROUND).map((photo) => photo.id)

/** One or two different photos of the first round, else null (a hand-edited address is ignored). */
export function firstRoundPicksOf(raw: unknown): string[] | null {
  if (typeof raw !== 'string') return null
  const picks = raw.split(',')
  const known = new Set(firstRoundPhotoIds())
  if (picks.length < 1 || picks.length > MAX_PICKS) return null
  if (new Set(picks).size !== picks.length) return null
  return picks.every((id) => known.has(id)) ? picks : null
}

/** The quiz's address search for these picks; none picked: the quiz from its start. */
export const firstRoundSearch = (
  picks: readonly string[],
): { first?: string } => (picks.length > 0 ? { first: picks.join(',') } : {})

/** A photo of the first round picked or taken back; a third is refused, any other photo ignored. */
export function toggleFirstRoundPick(
  picks: readonly string[],
  id: string,
): string[] | 'too-many' {
  if (!firstRoundPhotoIds().includes(id)) return [...picks]
  if (picks.includes(id)) return picks.filter((each) => each !== id)
  return picks.length >= MAX_PICKS ? 'too-many' : [...picks, id]
}
