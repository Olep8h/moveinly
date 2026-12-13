// A film's recordings, each without the silence at its ends, brought to one loudness together: one
// gain for the whole film, so a line spoken softly stays softer than the others.
import { mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { loudnessIn, speechIn, TARGET } from '../../src/voice/levels'
import { ffmpeg, secondsOf } from './ffmpeg'
import type { Loudness } from '../../src/voice/levels'

/** The films' sound: 48 kHz, the same voice in both channels. */
const FORMAT = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo'
/** What counts as silence at the ends of a recording. */
const SILENCE = 'silencedetect=noise=-45dB:duration=0.05'

const loudnorm = (more = '') =>
  `loudnorm=I=${TARGET.lufs}:TP=${TARGET.truePeakDb}:LRA=${TARGET.range}:print_format=json${more}`

export async function loudnessOf(file: string): Promise<Loudness> {
  const log = await ffmpeg(['-i', file, '-af', loudnorm(), '-f', 'null', '-'])
  return loudnessIn(log, 'input')
}

export async function levelLines(
  lines: { raw: string; ready: string }[],
): Promise<{ seconds: number[]; before: Loudness; after: Loudness }> {
  const folder = path.dirname(lines[0].ready)
  await rm(folder, { recursive: true, force: true })
  await mkdir(folder, { recursive: true })
  const whole = path.join(folder, 'whole.wav')
  const level = path.join(folder, 'level.wav')

  const speeches = []
  for (const { raw } of lines) {
    const log = await ffmpeg(['-i', raw, '-af', SILENCE, '-f', 'null', '-'])
    speeches.push(speechIn(log, await secondsOf(raw)))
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
  await ffmpeg([
    '-i',
    whole,
    '-af',
    `${loudnorm(measured)},${FORMAT}`,
    '-c:a',
    'pcm_s24le',
    level,
  ])
  const after = await loudnessOf(level)

  let from = 0
  const seconds: number[] = []
  for (const [index, { ready }] of lines.entries()) {
    const { start, end } = speeches[index]
    const to = from + (end - start)
    await ffmpeg([
      '-i',
      level,
      '-af',
      `atrim=${from}:${to},asetpts=PTS-STARTPTS`,
      '-c:a',
      'pcm_s16le',
      ready,
    ])
    seconds.push(await secondsOf(ready))
    from = to
  }
  await rm(whole)
  await rm(level)
  return { seconds, before, after }
}
