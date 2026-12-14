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
    if (['bpm', 'music-from', 'name'].some((name) => option(name)))
      throw new Error(
        '--bpm, --music-from and --name go with --music=<file in music/>',
      )
    return null
  }
  const file = asked.replace(/^(\.\/)?(video\/)?music\//, '')
  const track = path.join(MUSIC_FOLDER, file)
  if (file !== path.basename(file) || !existsSync(track))
    throw new Error(`There is no ${asked} in ${MUSIC_FOLDER}`)
  const bpm = numberOf(option('bpm'), 'bpm', 40, 240)
  const name = option('name') ?? path.parse(file).name
  // The films without music and those with a voice keep their own files.
  if (!/^[\p{L}\d][\p{L}\d _.-]*$/u.test(name) || name.startsWith('vo-'))
    throw new Error(`"${name}" cannot be in a film's name: give --name=<word>`)
  const fromSeconds = numberOf(option('music-from'), 'music-from', 0, 3600) ?? 0

  return {
    /** The film's file is named by it: `A1-cs-<name>.mp4`. */
    name,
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
