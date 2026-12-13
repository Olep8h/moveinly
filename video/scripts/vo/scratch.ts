// The stand-in voice: macOS's own Czech voice, to try rhythm and subtitles before there is a real
// one. Never for a published video (Apple's licence), so every file it makes says SCRATCH.
//
//   pnpm vo:scratch [--only=A1-vo] [--rate=185]
//
// An engine's whole job is what this file does: take `spokenText` of every line and leave a WAV at
// `soundPaths(film, voice).raw(line.id)`. The real one does the same for the voice "final".
import { execFile } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { soundPaths } from '../../src/voice/films'
import { spokenText } from '../../src/voice/script'
import { filmsAsked, option, run, scriptOf, SOUND } from './options'

const exec = promisify(execFile)
const VOICE = 'Zuzana'
/** Words a minute, as people talk in a short video. */
const rate = option('rate') ?? '185'

run(async () => {
  for (const film of filmsAsked()) {
    const paths = soundPaths(film, 'SCRATCH')
    const folder = path.join(SOUND, paths.folder)
    await rm(folder, { recursive: true, force: true })
    await mkdir(path.join(folder, 'raw'), { recursive: true })
    await writeFile(
      path.join(folder, 'raw', 'voice.txt'),
      `SCRATCH: macOS say, ${VOICE}. Not for publishing.\n`,
    )
    for (const line of await scriptOf(film)) {
      const wav = path.join(SOUND, paths.raw(line.id))
      const aiff = wav.replace(/\.wav$/, '.aiff')
      await exec('say', [
        '-v',
        VOICE,
        '-r',
        rate,
        '-o',
        aiff,
        '--',
        spokenText(line),
      ])
      await exec('afconvert', ['-f', 'WAVE', '-d', 'LEI16', aiff, wav])
      await rm(aiff)
      console.log(`  ${path.relative(process.cwd(), wav)}`)
    }
  }
})
