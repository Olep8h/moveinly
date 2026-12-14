// A film from one recording of its whole script, as a phone makes it (video/vo/RECORDING.md):
//
//   pnpm video:vo <recording> <a1|a3>        in the repository's root
//   pnpm vo <recording> <a1|a3>              here
//     --accept=04-fit-check[,...]  takes a line that was listened to although it was heard otherwise
//     --scratch                    the film says SCRATCH: for a recording not meant to be published
//
// Takes the noise away, finds the last whole take of every line, writes one WAV per line into
// vo/out/<film>/raw/, and from there on does what `vo:prepare` and `vo:render` do. When a line is
// not there, it says which and stops: no film is made.
import { execFile, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'
import { cutOf, piecesIn } from '../../src/voice/cut'
import { outputNameOf, soundPaths, VO_FILMS } from '../../src/voice/films'
import { silencesIn } from '../../src/voice/levels'
import { atTime, chooseTakes } from '../../src/voice/takes'
import { ffmpeg } from './ffmpeg'
import { loudnessOf } from './levelled'
import { option, run, scriptOf, SOUND, voiceAsked, words } from './options'
import { pythonAt, transcribe } from './transcribe'
import type { Stretch } from '../../src/voice/levels'
import type { VoFilmId } from '../../src/voice/films'
import type { PieceWord } from '../../src/voice/takes'

const exec = promisify(execFile)

/** The level the whole recording is brought to before it is cut, so silence means the same in all. */
const WORKING_LUFS = -20
/** How far over the level of what is left of the room's noise its peaks may reach. */
const NOISE_PEAKS_DB = 18
/** Silence between two pieces, seconds at least. */
const PAUSE = 0.3
/** Silence a piece keeps on either side when it is given to recognition, seconds. */
const MARGIN = 0.15
/** The voice should be at least this much louder than the room. */
const CLEAR_DB = 25

const cleanedSchema = z.object({
  seconds: z.number(),
  noiseDb: z.number(),
  voiceDb: z.number(),
  quietDb: z.number(),
  clipped: z.number(),
})

const USAGE =
  'Usage: pnpm video:vo <recording> <a1|a3>, e.g. pnpm video:vo "~/Downloads/moje nahrávka.m4a" a1'

function asked(): { recording: string; film: VoFilmId } {
  if (words.length !== 2) throw new Error(USAGE)
  const [file, name] = words
  const film = (Object.keys(VO_FILMS) as VoFilmId[]).find(
    (id) => VO_FILMS[id].script === name.toLowerCase(),
  )
  if (!film) throw new Error(USAGE)
  // pnpm runs the script in its package's folder; the path was written where the command was typed.
  const home = process.env.HOME ?? ''
  const recording = path.resolve(
    process.env.INIT_CWD ?? '.',
    file.replace(/^~(?=\/)/, home),
  )
  if (!existsSync(recording)) throw new Error(`There is no file ${recording}`)
  return { recording, film }
}

/** Stretches of a sound put together into a WAV. */
async function cutInto(from: string, stretches: Stretch[], to: string) {
  const parts = stretches.map(
    ({ start, end }, index) =>
      `[0:a]atrim=${start.toFixed(4)}:${end.toFixed(4)},asetpts=PTS-STARTPTS[a${index}]`,
  )
  const names = parts.map((_, index) => `[a${index}]`).join('')
  await ffmpeg([
    '-i',
    from,
    '-filter_complex',
    `${parts.join(';')};${names}concat=n=${parts.length}:v=0:a=1[out]`,
    '-map',
    '[out]',
    '-c:a',
    'pcm_s16le',
    to,
  ])
}

/** The recording without its noise, at the working level, and where in it something is said. */
async function cleaned(recording: string, workshop: string) {
  const quiet = path.join(workshop, 'clean.wav')
  const { stdout } = await exec(pythonAt(), [
    path.resolve('vo/clean.py'),
    recording,
    quiet,
  ])
  const sound = cleanedSchema.parse(JSON.parse(stdout))
  const { lufs, truePeakDb } = await loudnessOf(quiet)
  const gain = Math.min(WORKING_LUFS - lufs, -1 - truePeakDb)
  const file = path.join(workshop, 'level.wav')
  await ffmpeg(['-i', quiet, '-af', `volume=${gain}dB`, file])

  console.log(
    `  ${sound.seconds.toFixed(1)} s, ${lufs} LUFS; noise ${sound.noiseDb.toFixed(0)} dB, without it ${sound.quietDb.toFixed(0)} dB`,
  )
  if (sound.voiceDb - sound.noiseDb < CLEAR_DB)
    console.log(
      '  ! The room is loud, or the phone was far away: listen to the film closely.',
    )
  if (sound.clipped > 0)
    console.log(
      `  ! Too loud in ${sound.clipped} places, the sound is cut off there: hold the phone further away.`,
    )
  // `silencedetect` looks at peaks, and a noise's peaks stand well over its level.
  const threshold = Math.max(
    -50,
    Math.min(-32, sound.quietDb + gain + NOISE_PEAKS_DB),
  )
  const log = await ffmpeg([
    '-i',
    file,
    '-af',
    `silencedetect=noise=${threshold.toFixed(1)}dB:duration=${PAUSE}`,
    '-f',
    'null',
    '-',
  ])
  const pieces = piecesIn(silencesIn(log, sound.seconds), sound.seconds)
  if (pieces.length === 0) throw new Error('The recording is silent')
  return { file, pieces }
}

/** What is said, piece by piece: whole recordings are not given to recognition, it skips repeats. */
async function heardIn(
  file: string,
  pieces: Stretch[],
  workshop: string,
): Promise<PieceWord[]> {
  const starts = pieces.map(({ start }) => Math.max(0, start - MARGIN))
  const files = pieces.map((_, index) =>
    path.join(workshop, `piece-${String(index).padStart(3, '0')}.wav`),
  )
  for (const [index, { end }] of pieces.entries())
    await cutInto(
      file,
      [{ start: starts[index], end: end + MARGIN }],
      files[index],
    )
  const heard = await transcribe(files)
  return heard.flatMap((found, piece) =>
    found.map((word) => ({
      text: word.text,
      piece,
      start: word.start + starts[piece],
      end: word.end + starts[piece],
    })),
  )
}

const textOf = (heard: PieceWord[]) => heard.map(({ text }) => text).join(' ')

/** Runs another of the voice commands to its end, with its words on the screen. */
function command(script: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'pnpm',
      ['exec', 'tsx', `scripts/vo/${script}.ts`, ...args],
      { stdio: 'inherit' },
    )
    child.on('error', reject)
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${script} failed: no film`)),
    )
  })
}

run(async () => {
  const { recording, film } = asked()
  const voice = voiceAsked()
  const script = await scriptOf(film)
  const accepted = option('accept')?.split(',') ?? []
  console.log(`${outputNameOf(film, voice)} from ${recording}`)

  const workshop = await mkdtemp(path.join(tmpdir(), 'moveinly-recording-'))
  try {
    const { file, pieces } = await cleaned(recording, workshop)
    console.log(`  ${pieces.length} pieces between pauses; listening…`)
    const heard = await heardIn(file, pieces, workshop)
    const { takes, problems, notes } = chooseTakes(script, heard, accepted)
    if (problems.length > 0) {
      const all = pieces
        .map((piece, index) => ({
          at: atTime(piece.start),
          text: textOf(heard.filter((word) => word.piece === index)),
        }))
        .filter(({ text }) => text)
        .map(({ at, text }) => `  ${at}  ${text}`)
      throw new Error(
        `\n${problems.join('\n')}\n\nAll that was heard:\n${all.join('\n')}\n\n` +
          'No film was made. Record the phrase again, whole, after the others (the last whole one counts),\n' +
          'or, if it is right to your ear, add --accept=<line>.',
      )
    }

    const paths = soundPaths(film, voice)
    await rm(path.join(SOUND, paths.folder), { recursive: true, force: true })
    await mkdir(path.join(SOUND, paths.folder, 'raw'), { recursive: true })
    const cuts = takes.map((take) => cutOf(take, heard, pieces))
    for (const [index, line] of script.entries()) {
      await cutInto(
        file,
        cuts[index].stretches,
        path.join(SOUND, paths.raw(line.id)),
      )
      const { from, to } = takes[index]
      console.log(
        `  ${line.id} at ${atTime(heard[from].start)}: ${textOf(heard.slice(from, to))}`,
      )
      for (const each of cuts[index].tight)
        console.log(`  ! ${line.id}: ${each}, listen to where it is cut`)
    }
    for (const note of notes) console.log(`  ! ${note}`)
    const left = pieces
      .map((_, piece) =>
        textOf(
          heard.filter(
            (word, index) =>
              word.piece === piece &&
              !takes.some(({ from, to }) => index >= from && index < to),
          ),
        ),
      )
      .filter(Boolean)
    if (left.length > 0) console.log(`  left out: ${left.join(' | ')}`)
    await writeFile(
      path.join(SOUND, paths.folder, 'raw', 'voice.txt'),
      `${path.basename(recording)}\n`,
    )
  } finally {
    await rm(workshop, { recursive: true, force: true })
  }

  const args = [`--only=${film}`, ...(voice === 'SCRATCH' ? ['--scratch'] : [])]
  await command('prepare', args)
  await command('render', args)
  console.log(`\n${path.resolve('out', `${outputNameOf(film, voice)}.mp4`)}`)
})
