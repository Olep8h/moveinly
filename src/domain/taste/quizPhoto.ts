// A photo of the taste quiz with its tags. The files are in `public/quiz/` (sources in `SOURCES.md` there).
import type { MaterialId, PaletteId, TasteStyleId } from './styles'

export interface QuizPhoto<TRound extends string = string> {
  id: string
  round: TRound
  style: TasteStyleId
  secondStyle?: TasteStyleId
  palette: PaletteId
  materials: readonly MaterialId[]
  service: 'pexels' | 'unsplash'
  /** The photo's page on the service. */
  source: string
  /** What is in the picture, without naming its style. */
  alt: { en: string; cs: string }
}

export type QuizPhotoRow<TRound extends string> = [
  round: TRound,
  style: TasteStyleId,
  /** The photo's number (Pexels) or short name (Unsplash) on its service. */
  number: string,
  palette: PaletteId,
  materials: MaterialId[],
  en: string,
  cs: string,
  secondStyle?: TasteStyleId,
]

export function fromRow<TRound extends string>([
  round,
  style,
  number,
  palette,
  materials,
  en,
  cs,
  secondStyle,
]: QuizPhotoRow<TRound>): QuizPhoto<TRound> {
  const service = /^\d+$/.test(number) ? 'pexels' : 'unsplash'
  return {
    id: `${style}-${service}-${number}`,
    round,
    style,
    ...(secondStyle ? { secondStyle } : {}),
    palette,
    materials,
    service,
    source:
      service === 'pexels'
        ? `https://www.pexels.com/photo/${number}/`
        : `https://unsplash.com/photos/${number}`,
    alt: { en, cs },
  }
}

export function photoPath(id: string, size: 640 | 1280): string {
  return `/quiz/${id}-${size}.webp`
}
