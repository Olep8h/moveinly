// The music a render is asked for (`--music`, `--music-from`, `--bpm`): a file of `music/`, and the
// gain that brings the part under a film to `MUSIC_TARGET`.
import { existsSync } from 'node:fs'
import path from 'node:path'
import { FPS } from '../src/motion/time'
import { gainFor } from '../src/music/music'
import { loudnessIn, PEAK_LIMIT_DB } from '../src/voice/levels'
import { ffmpeg, secondsOf } from './vo/ffmpeg'
import { loudnessOf } from './vo/levelled'
import type { Music } from '../src/music/music'

/** Git-ignored; the public folder of a render with music. */
export const MUSIC_FOLDER = path.resolve('music')

function numberOf(
  text: string | undefined,
  name: string,
  from: number,
  to: number,
) {
  if (text === undefined) return undefined
  const value = Number(text.replace(',', '.'))
  if (text.trim() === '' || !(value >= from && value <= to))
    throw new Error(`--${name} is a number from ${from} to ${to}`)
  return value
}

/** Null when no music is asked for. */
export function musicAsked(option: (name: string) => string | undefined) {
  const asked = option('music')
  if (!asked) {
    if (option('bpm') || option('music-from'))
      throw new Error('--bpm and --music-from go with --music=<file in music/>')
    return null
  }
  const file = asked.replace(/^(\.\/)?(video\/)?music\//, '')
  const track = path.join(MUSIC_FOLDER, file)
  if (file !== path.basename(file) || !existsSync(track))
    throw new Error(`There is no ${asked} in ${MUSIC_FOLDER}`)
  const bpm = numberOf(option('bpm'), 'bpm', 40, 240)
  const fromSeconds = numberOf(option('music-from'), 'music-from', 0, 3600) ?? 0

  return {
    async forFilm(frames: number): Promise<Music> {
      const seconds = frames / FPS
      const left = (await secondsOf(track)) - fromSeconds
      if (left < seconds)
        throw new Error(
          `${file} has ${Math.max(0, left).toFixed(1)} s from there, the film is ${seconds.toFixed(1)} s`,
        )
      const log = await ffmpeg([
        ...['-ss', String(fromSeconds), '-t', String(seconds), '-i', track],
        ...['-vn', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
      ])
      const measured = loudnessIn(log, 'input')
      const gainDb = gainFor(measured)
      console.log(
        `  ${file} from ${fromSeconds} s: ${measured.lufs} LUFS, gain ${gainDb} dB${bpm ? `, ${bpm} BPM` : ''}`,
      )
      return { file, fromSeconds, gainDb, ...(bpm ? { bpm } : {}) }
    },
  }
}

/** The finished film's loudness as a line to read; a peak over the limit is an error. */
export async function filmLoudness(film: string): Promise<string> {
  const { lufs, truePeakDb } = await loudnessOf(film)
  if (truePeakDb > PEAK_LIMIT_DB)
    throw new Error(`True peak ${truePeakDb} dB, over ${PEAK_LIMIT_DB} dB`)
  return `${path.basename(film)}: ${lufs} LUFS, true peak ${truePeakDb} dB`
}
