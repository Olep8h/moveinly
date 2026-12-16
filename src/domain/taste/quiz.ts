// The taste quiz as it is taken now (version 2): nine rounds of four photos, up to two rounds of two
// when the first two styles are close (`duels.ts`), then colours and materials picked directly.
import { DUEL_PHOTOS, QUIZ_PHOTOS } from './quizPhotos'
import { V1_PHOTOS } from './quizV1'
import type { QuizPhoto } from './quizPhoto'
import type { MaterialId, PaletteId } from './styles'

export const QUIZ_VERSION = 2

export const ROUND_IDS = [
  'L1',
  'L2',
  'L3',
  'L4',
  'L5',
  'L6',
  'L7',
  'B',
  'K',
] as const
export type RoundId = (typeof ROUND_IDS)[number]

export type RoomType = 'living' | 'bedroom' | 'kitchen'

export interface QuizRound {
  id: RoundId
  room: RoomType
}

export const QUIZ_ROUNDS: readonly QuizRound[] = ROUND_IDS.map((id) => ({
  id,
  room: id === 'B' ? 'bedroom' : id === 'K' ? 'kitchen' : 'living',
}))

/** A round takes up to two photos; none at all is an answer too ("None of these"). */
export const MAX_PICKS = 2
export const MAX_PALETTES = 2
export const MAX_MATERIALS = 3

/** The materials asked about: those of furniture (brick and plaster are walls). */
export const ASKED_MATERIALS = [
  'light-wood',
  'wood',
  'dark-wood',
  'fabric',
  'leather',
  'metal',
  'rattan',
  'stone',
] as const satisfies readonly MaterialId[]
export type AskedMaterialId = (typeof ASKED_MATERIALS)[number]

export const materialPhotoPath = (id: AskedMaterialId): string =>
  `/quiz/materials/${id}.webp`

/** Five colours of each palette's board, from the walls to the accent. */
export const PALETTE_BOARDS: Record<PaletteId, readonly string[]> = {
  light: ['#fbfaf7', '#f0ebe1', '#e3d5bf', '#d5dde0', '#b9c7c4'],
  neutral: ['#efebe4', '#d6cfc4', '#b3aa9d', '#8b857c', '#5b5751'],
  warm: ['#f3e3cd', '#dcb083', '#c57a4a', '#9a5331', '#6a4a32'],
  dark: ['#5d5f61', '#3d4143', '#2b3335', '#3a2a22', '#14181a'],
  colourful: ['#f6f1e7', '#d9a521', '#c8503c', '#2f7a68', '#2f5d8c'],
}

export function photosOfRound(round: RoundId): QuizPhoto[] {
  return QUIZ_PHOTOS.filter((photo) => photo.round === round)
}

const PHOTO_BY_ID: ReadonlyMap<string, QuizPhoto> = new Map(
  [...V1_PHOTOS, ...QUIZ_PHOTOS, ...DUEL_PHOTOS].map((photo) => [
    photo.id,
    photo,
  ]),
)

/** A photo of any version: a result made from the first quiz still shows its photos. */
export function photoById(id: string): QuizPhoto | undefined {
  return PHOTO_BY_ID.get(id)
}
