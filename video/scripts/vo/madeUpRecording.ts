// A made-up phone recording of a film's script, to try `pnpm video:vo` without a person: the
// stand-in voice with a room's noise and pauses, and one line first said wrongly, then begun and
// broken off, then said whole.
//
//   pnpm vo:made-up --only=A1-vo     (after pnpm vo:scratch)
//   pnpm vo vo/out/a1-recording-SCRATCH.m4a a1 --scratch
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { soundPaths, VO_FILMS } from '../../src/voice/films'
import { filmsAsked, run, scriptOf, SOUND } from './options'
import { pythonAt } from './transcribe'
import type { VoFilmId } from '../../src/voice/films'

const exec = promisify(execFile)

/** The scene whose line goes wrong, and what is said before it goes right. */
const MISTAKES: Record<VoFilmId, { scene: string; said: string[] }> = {
  'A1-vo': {
    scene: 'fit-check',
    said: ['Tenhle gauč blokuje okno.', 'Tenhle gauč'],
  },
  'A3-vo': {
    scene: 'reading',
    said: ['Aplikace na něm najde dveře.', 'Aplikace na něm'],
  },
}

run(async () => {
  const workshop = await mkdtemp(path.join(tmpdir(), 'moveinly-made-up-'))
  for (const film of filmsAsked()) {
    const paths = soundPaths(film, 'SCRATCH')
    const sounds: string[] = []
    for (const { id, scene } of await scriptOf(film)) {
      const line = path.join(SOUND, paths.raw(id))
      if (!existsSync(line))
        throw new Error(`No ${line}: run "pnpm vo:scratch" first`)
      if (scene === MISTAKES[film].scene)
        for (const [index, text] of MISTAKES[film].said.entries()) {
          const wrong = path.join(workshop, `${film}-${index}.aiff`)
          await exec('say', ['-v', 'Zuzana', '-r', '185', '-o', wrong, text])
          sounds.push(wrong)
        }
      sounds.push(line)
    }
    const out = path.join(
      SOUND,
      `${VO_FILMS[film].script}-recording-SCRATCH.m4a`,
    )
    await exec(pythonAt(), [
      path.resolve('vo/made_up_recording.py'),
      out,
      ...sounds,
    ])
    console.log(path.relative('.', out))
  }
  await rm(workshop, { recursive: true })
})
