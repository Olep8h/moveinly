// From one recording per line to a film's sound: the silence cut off, one loudness, and every
// word's time for the subtitles and the scenes' lengths.
//
//   pnpm vo:prepare [--scratch] [--only=A1-vo]
//
// Reads vo/<film>.cs.md and vo/out/<film>/raw/<line>.wav (one per line of the script), writes
// vo/out/<film>/ready/ and vo/out/<film>/voice.json. Says how much of the script was recognised:
// for a real voice that is a check of how clearly it speaks.
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { alignWords, outOfPauses, recognitionOf } from '../../src/voice/align'
import { outputNameOf, soundPaths } from '../../src/voice/films'
import { PEAK_LIMIT_DB } from '../../src/voice/levels'
import { voiceSchema } from '../../src/voice/voiceFile'
import { levelLines } from './levelled'
import { filmsAsked, run, scriptOf, SOUND, voiceAsked } from './options'
import { transcribe } from './transcribe'
import type { VoFilmId, VoiceKind } from '../../src/voice/films'
import type { VoiceFile } from '../../src/voice/voiceFile'

/** Under this share of recognised words the voice, or its text, needs a listen. */
const CLEAR_ENOUGH = 0.9

async function speakerOf(folder: string): Promise<string> {
  const note = path.join(folder, 'raw', 'voice.txt')
  return existsSync(note) ? (await readFile(note, 'utf8')).trim() : 'not named'
}

async function prepare(film: VoFilmId, voice: VoiceKind) {
  const paths = soundPaths(film, voice)
  const script = await scriptOf(film)
  const files = script.map((line) => ({
    raw: path.join(SOUND, paths.raw(line.id)),
    ready: path.join(SOUND, paths.ready(line.id)),
  }))
  const missing = files.filter(({ raw }) => !existsSync(raw))
  if (missing.length > 0)
    throw new Error(
      `${outputNameOf(film, voice)} needs one WAV per line; missing:\n` +
        missing.map(({ raw }) => `  ${path.relative('.', raw)}`).join('\n'),
    )

  console.log(`${outputNameOf(film, voice)}`)
  const { lines, before, after } = await levelLines(files)
  console.log(
    `  loudness ${before.lufs} -> ${after.lufs} LUFS, true peak ${before.truePeakDb} -> ${after.truePeakDb} dB`,
  )
  if (after.truePeakDb > PEAK_LIMIT_DB)
    throw new Error(`True peak over ${PEAK_LIMIT_DB} dB`)

  const heard = await transcribe(files.map(({ ready }) => ready))
  const timed = script.map((line, index) =>
    alignWords(
      line.words,
      outOfPauses(heard[index], lines[index].pauses),
      lines[index].seconds,
    ),
  )
  script.forEach((line, index) => {
    const { words, recognised, doubtful } = recognitionOf(timed[index])
    const others = doubtful
      .map(({ text, heard: as }) => `"${text}" ${as ? `as "${as}"` : 'missed'}`)
      .join(', ')
    console.log(
      `  ${line.id} ${lines[index].seconds.toFixed(2)} s, ${recognised}/${words}` +
        (others ? `: ${others}` : ''),
    )
  })
  const all = recognitionOf(timed.flat())
  const share = all.recognised / all.words
  console.log(
    `  recognised ${all.recognised} of ${all.words} words (${Math.round(share * 100)} %)` +
      (share < CLEAR_ENOUGH ? ': listen to the lines above' : ''),
  )

  const file: VoiceFile = voiceSchema.parse({
    voice: await speakerOf(path.join(SOUND, paths.folder)),
    lines: script.map((line, index) => ({
      id: line.id,
      scene: line.scene,
      file: paths.ready(line.id),
      seconds: lines[index].seconds,
      words: timed[index],
    })),
  })
  await writeFile(
    path.join(SOUND, paths.voice),
    `${JSON.stringify(file, null, 2)}\n`,
  )
}

run(async () => {
  for (const film of filmsAsked()) await prepare(film, voiceAsked())
})
