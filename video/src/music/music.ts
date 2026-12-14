// A film's background music, optional: a file of `music/` (git-ignored; the owner's own choice), as
// loud as `scripts/music.ts` worked out, and the fades. Without it a film is exactly as before.

export interface Music {
  /** A file's name in `music/`. */
  file: string
  /** Where in the track the film starts, seconds: the first beat, when the film keeps to the beat. */
  fromSeconds: number
  /** From the track's loudness to `MUSIC_TARGET`, decibels. */
  gainDb: number
  /** Beats a minute: the landings and the price then fall on the beat (`beat.ts`). */
  bpm?: number
}

/** Under a film, not in front of it (owner, 2026-12-14). */
export const MUSIC_TARGET = { lufs: -18, truePeakDb: -2 } as const

const FADE_IN_SECONDS = 0.5
const FADE_OUT_SECONDS = 1

/** The gain to the target, less when the track's peaks would pass the limit. */
export function gainFor(measured: { lufs: number; truePeakDb: number }) {
  const gain = Math.min(
    MUSIC_TARGET.lufs - measured.lufs,
    MUSIC_TARGET.truePeakDb - measured.truePeakDb,
  )
  return Math.round(gain * 100) / 100
}

/** The volume in a frame: in from silence, and out to it on the film's last frame. */
export function volumeAt(
  frame: number,
  film: { durationInFrames: number; fps: number },
  gainDb: number,
): number {
  const fadeIn = frame / (FADE_IN_SECONDS * film.fps)
  const fadeOut =
    (film.durationInFrames - 1 - frame) / (FADE_OUT_SECONDS * film.fps)
  const share = Math.min(1, Math.max(0, Math.min(fadeIn, fadeOut)))
  return share * 10 ** (gainDb / 20)
}
