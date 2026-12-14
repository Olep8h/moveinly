// Samples of a synthetic voice for the owner to choose from: the same three lines of A1's script by
// Piper's Czech voices, at the films' loudness, with what can be measured about each.
//
//   pnpm vo:samples
//
// Writes vo/out/samples/*.wav and README.txt beside them. Piper has an environment of its own
// outside the repository (video/vo/README.md). Numbers do not say whether a voice sounds natural.
import { execFile, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'
import { alignWords, recognitionOf } from '../../src/voice/align'
import { spokenText, syllablesIn } from '../../src/voice/script'
import { levelLines } from './levelled'
import { run, scriptOf, SOUND } from './options'
import { pythonAt, transcribe } from './transcribe'
import type { ScriptLine } from '../../src/voice/script'

const exec = promisify(execFile)
const PIPER =
  process.env.MOVEINLY_PIPER_PYTHON ??
  path.join(homedir(), '.moveinly-vo/piper/bin/python')
const OUT = path.join(SOUND, 'samples')

/** A question, two short sentences with a point to make, and the name. */
const SCENES = ['a1-hook', 'fit-check', 'end-card']

interface Variant {
  name: string
  about: string
  voice: 'cs_CZ-jirka-medium' | 'cs_CZ-kasandra-medium'
  seed: number
  /** Over 1 is slower. */
  length_scale: number
  /** How much the sound varies, and how much the lengths of the sounds do. */
  noise_scale: number
  noise_w: number
  /** Seconds. */
  between_sentences: number
  between_lines: number
}

const VARIANTS: Variant[] = [
  {
    name: 'piper-jirka-default',
    about: "the voice's own settings",
    voice: 'cs_CZ-jirka-medium',
    seed: 1,
    length_scale: 1,
    noise_scale: 0.5,
    noise_w: 0.333,
    between_sentences: 0.35,
    between_lines: 0.9,
  },
  {
    name: 'piper-jirka-slow',
    about: 'slower, longer pauses, a narrator taking his time',
    voice: 'cs_CZ-jirka-medium',
    seed: 1,
    length_scale: 1.15,
    noise_scale: 0.5,
    noise_w: 0.4,
    between_sentences: 0.5,
    between_lines: 1.1,
  },
  {
    name: 'piper-jirka-lively',
    about: 'a little faster, more variation in melody and rhythm',
    voice: 'cs_CZ-jirka-medium',
    seed: 1,
    length_scale: 0.95,
    noise_scale: 0.8,
    noise_w: 0.8,
    between_sentences: 0.3,
    between_lines: 0.8,
  },
  {
    name: 'piper-jirka-brisk',
    about: "a fifth faster: the voice's own tempo is slow for a short film",
    voice: 'cs_CZ-jirka-medium',
    seed: 1,
    length_scale: 0.8,
    noise_scale: 0.4,
    noise_w: 0.333,
    between_sentences: 0.3,
    between_lines: 0.8,
  },
  {
    name: 'piper-kasandra-default',
    about: "a woman's voice, its own settings; its licence needs a look first",
    voice: 'cs_CZ-kasandra-medium',
    seed: 1,
    length_scale: 1.2,
    noise_scale: 0.667,
    noise_w: 0.8,
    between_sentences: 0.4,
    between_lines: 1,
  },
]

const measuredSchema = z.array(
  z.object({
    seconds: z.number(),
    spokenSeconds: z.number(),
    pitchHz: z.number(),
    pitchRangeSemitones: z.number(),
    clipped: z.number(),
    firstDb: z.number(),
    lastDb: z.number(),
  }),
)

/** Runs Piper with its jobs on standard input. */
function say(jobs: unknown[]): Promise<void> {
  if (!existsSync(PIPER))
    throw new Error(
      `No Python at ${PIPER}: set up Piper once (video/vo/README.md)`,
    )
  return new Promise((resolve, reject) => {
    const child = spawn(PIPER, [path.resolve('vo/piper_say.py')], {
      stdio: ['pipe', 'inherit', 'inherit'],
    })
    child.on('error', reject)
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error('Piper failed')),
    )
    child.stdin.end(JSON.stringify(jobs))
  })
}

function reportOf(
  variant: Variant,
  lines: ScriptLine[],
  heard: Awaited<ReturnType<typeof transcribe>>[number],
  measured: z.infer<typeof measuredSchema>[number],
  level: string,
): string {
  const { words, recognised, doubtful } = recognitionOf(
    alignWords(
      lines.flatMap((line) => line.words),
      heard,
      measured.seconds,
    ),
  )
  const syllables = syllablesIn(lines.map(spokenText).join(' '))
  const others = doubtful
    .map(({ text, heard: as }) => `"${text}" as "${as ?? '-'}"`)
    .join(', ')
  return [
    `${variant.name}.wav: ${variant.about}`,
    `  ${variant.voice}, seed ${variant.seed}, length_scale ${variant.length_scale}, noise_scale ${variant.noise_scale}, noise_w ${variant.noise_w}; pauses ${variant.between_sentences} s between sentences, ${variant.between_lines} s between lines`,
    `  ${measured.seconds.toFixed(1)} s, ${(syllables / measured.spokenSeconds).toFixed(1)} syllables a second while speaking, ${level}`,
    `  recognised ${recognised} of ${words} words${others ? ` (${others})` : ''}`,
    `  pitch ${Math.round(measured.pitchHz)} Hz, moving within ${measured.pitchRangeSemitones.toFixed(1)} semitones (10th to 90th percentile)`,
    `  clipped samples ${measured.clipped}; the first and last 10 ms at ${Math.round(measured.firstDb)} and ${Math.round(measured.lastDb)} dB`,
  ].join('\n')
}

run(async () => {
  const lines = (await scriptOf('A1-vo')).filter(({ scene }) =>
    SCENES.includes(scene),
  )
  const workshop = await mkdtemp(path.join(tmpdir(), 'moveinly-samples-'))
  const rawOf = ({ name }: Variant) => path.join(workshop, `${name}.wav`)
  const outOf = ({ name }: Variant) => path.join(OUT, `${name}.wav`)
  await say(
    VARIANTS.map((variant) => ({
      ...variant,
      lines: lines.map(spokenText),
      out: rawOf(variant),
    })),
  )
  await mkdir(OUT, { recursive: true })
  const levels: string[] = []
  for (const variant of VARIANTS) {
    const ready = path.join(workshop, 'ready', 'sample.wav')
    const { after } = await levelLines([{ raw: rawOf(variant), ready }])
    await copyFile(ready, outOf(variant))
    levels.push(`${after.lufs} LUFS, true peak ${after.truePeakDb} dB`)
  }
  await rm(workshop, { recursive: true })

  const files = VARIANTS.map(outOf)
  const heard = await transcribe(files)
  const { stdout } = await exec(pythonAt(), [
    path.resolve('vo/measure.py'),
    ...files,
  ])
  const measured = measuredSchema.parse(JSON.parse(stdout))
  const reports = VARIANTS.map((variant, index) =>
    reportOf(variant, lines, heard[index], measured[index], levels[index]),
  )
  const text = [
    'Samples of synthetic Czech voices. Made and measured by "pnpm vo:samples", listened to by nobody:',
    'the numbers do not say whether a voice sounds natural. Not for publishing before one is chosen.',
    'Licences: video/vo/README.md.',
    '',
    ...lines.map((line) => `  ${spokenText(line)}`),
    '',
    reports.join('\n\n'),
    '',
  ].join('\n')
  await writeFile(path.join(OUT, 'README.txt'), text)
  console.log(text)
})
