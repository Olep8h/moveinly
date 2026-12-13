// The films with a voice: which variant's scenes they play and where their script and sound are.
import type { VariantId } from '../script/scenes'

export const VO_FILMS = {
  'A1-vo': { variant: 'A1', script: 'a1' },
  'A3-vo': { variant: 'A3', script: 'a3' },
} as const satisfies Record<string, { variant: VariantId; script: string }>

export type VoFilmId = keyof typeof VO_FILMS
export const VO_FILM_IDS = Object.keys(VO_FILMS) as VoFilmId[]

/**
 * Whose voice: the film's own, or a stand-in to try the pipeline with. Everything made with the
 * stand-in says SCRATCH in its name: its licence does not cover a published video.
 */
export const VOICES = ['final', 'SCRATCH'] as const
export type VoiceKind = (typeof VOICES)[number]

const mark = (voice: VoiceKind) => (voice === 'SCRATCH' ? '-SCRATCH' : '')

/** "A1-vo-cs": the composition, and with the stand-in's mark the name of the rendered file. */
export const compositionIdOf = (film: VoFilmId) => `${film}-cs`
export const outputNameOf = (film: VoFilmId, voice: VoiceKind) =>
  `${compositionIdOf(film)}${mark(voice)}`

/** Paths under `vo/out/` (the bundler's public folder), with forward slashes. */
export function soundPaths(film: VoFilmId, voice: VoiceKind) {
  const folder = `${VO_FILMS[film].script}${mark(voice)}`
  return {
    folder,
    /** As the engine made it: one file per line. */
    raw: (lineId: string) => `${folder}/raw/${lineId}${mark(voice)}.wav`,
    /** Trimmed and levelled: what the film plays. */
    ready: (lineId: string) => `${folder}/ready/${lineId}${mark(voice)}.wav`,
    /** The words' times (`voiceSchema`). */
    voice: `${folder}/voice${mark(voice)}.json`,
  }
}

/** What to say when a film has no sound. */
export function noVoiceMessage(film: VoFilmId, voice: VoiceKind): string {
  const { folder, voice: file } = soundPaths(film, voice)
  return (
    `${outputNameOf(film, voice)} has no voice yet: vo/out/${file} is missing. ` +
    `Put one WAV per line into vo/out/${folder}/raw/ and run "pnpm vo:prepare", ` +
    `or try it with the scratch voice: "pnpm vo:scratch" (video/vo/README.md).`
  )
}
