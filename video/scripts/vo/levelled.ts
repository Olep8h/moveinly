// A film's recordings, each without the silence at its ends, brought to one loudness together: one
// gain for the whole film, so a line spoken softly stays softer than the others.
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  loudnessIn,
  silencesIn,
  speechIn,
  TARGET,
} from '../../src/voice/levels'
import { ffmpeg, secondsOf } from './ffmpeg'
import type { Loudness, Stretch } from '../../src/voice/levels'

/** The films' sound: 48 kHz, the same voice in both channels. */
const FORMAT = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo'
/** What counts as silence at the ends of a recording. */
const SILENCE = 'silencedetect=noise=-45dB:duration=0.05'

/** Nearer to the target than this nobody hears, LU. */
const CLOSE_LU = 0.2

const loudnorm = (more = '', lufs: number = TARGET.lufs) =>
  `loudnorm=I=${lufs}:TP=${TARGET.truePeakDb}:LRA=${TARGET.range}:print_format=json${more}`

export async function loudnessOf(file: string): Promise<Loudness> {
  const log = await ffmpeg([
    '-i',
    file,
    '-vn',
    '-af',
    loudnorm(),
    '-f',
    'null',
    '-',
  ])
  return loudnessIn(log, 'input')
}

export interface Levelled {
  lines: { seconds: number; pauses: Stretch[] }[]
  before: Loudness
  after: Loudness
}

export async function levelLines(
  lines: { raw: string; ready: string }[],
): Promise<Levelled> {
  const folder = path.dirname(lines[0].ready)
  await rm(folder, { recursive: true, force: true })
  await mkdir(folder, { recursive: true })
  const workshop = await mkdtemp(path.join(tmpdir(), 'moveinly-vo-'))
  const whole = path.join(workshop, 'whole.wav')
  const levelFile = path.join(workshop, 'level.wav')

  const speeches: (Stretch & { pauses: Stretch[] })[] = []
  for (const { raw } of lines) {
    const log = await ffmpeg(['-i', raw, '-af', SILENCE, '-f', 'null', '-'])
    const seconds = await secondsOf(raw)
    const silences = silencesIn(log, seconds)
    const { start, end } = speechIn(silences, seconds)
    const pauses = silences.map((each) => ({
      start: each.start - start,
      end: each.end - start,
    }))
    speeches.push({ start, end, pauses })
  }
  const trims = speeches.map(
    ({ start, end }, index) =>
      `[${index}:a]atrim=${start}:${end},asetpts=PTS-STARTPTS,${FORMAT}[a${index}]`,
  )
  await ffmpeg([
    ...lines.flatMap(({ raw }) => ['-i', raw]),
    '-filter_complex',
    `${trims.join(';')};${trims.map((_, index) => `[a${index}]`).join('')}concat=n=${lines.length}:v=0:a=1[whole]`,
    '-map',
    '[whole]',
    '-c:a',
    'pcm_s24le',
    whole,
  ])

  const before = await loudnessOf(whole)
  const measured =
    `:measured_I=${before.lufs}:measured_TP=${before.truePeakDb}` +
    `:measured_LRA=${before.range}:measured_thresh=${before.threshold}` +
    `:offset=${before.offset}:linear=true`
  const level = async (lufs: number) => {
    await ffmpeg([
      '-i',
      whole,
      '-af',
      `${loudnorm(measured, lufs)},${FORMAT}`,
      '-c:a',
      'pcm_s24le',
      levelFile,
    ])
    return loudnessOf(levelFile)
  }
  let after = await level(TARGET.lufs)
  // One gain for all is not possible when a peak would pass the limit: loudnorm then follows the
  // voice, and lands a little off. Aimed by as much to the other side it comes closer.
  if (Math.abs(after.lufs - TARGET.lufs) > CLOSE_LU)
    after = await level(TARGET.lufs + (TARGET.lufs - after.lufs))

  let from = 0
  const levelled: Levelled['lines'] = []
  for (const [index, { ready }] of lines.entries()) {
    const { start, end, pauses } = speeches[index]
    const to = from + (end - start)
    await ffmpeg([
      '-i',
      levelFile,
      '-af',
      `atrim=${from}:${to},asetpts=PTS-STARTPTS`,
      '-c:a',
      'pcm_s16le',
      ready,
    ])
    levelled.push({ seconds: await secondsOf(ready), pauses })
    from = to
  }
  await rm(workshop, { recursive: true })
  return { lines: levelled, before, after }
}
