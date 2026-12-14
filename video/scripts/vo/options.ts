// What every voice command takes: `--scratch` for the stand-in voice, `--only=A1-vo` for one film.
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import { VO_FILM_IDS, VO_FILMS } from '../../src/voice/films'
import { parseScript } from '../../src/voice/script'
import type { VoFilmId, VoiceKind } from '../../src/voice/films'
import type { ScriptLine } from '../../src/voice/script'

const args = process.argv.slice(2)
export const flag = (name: string) => args.includes(`--${name}`)
export const option = (name: string) =>
  args
    .find((arg) => arg.startsWith(`--${name}=`))
    ?.split('=')
    .slice(1)
    .join('=')

/** What is not a flag: `pnpm vo <recording> <film>`. */
export const words = args.filter((arg) => !arg.startsWith('--'))

/** The public folder of the films' sound. */
export const SOUND = path.resolve('vo/out')

export const voiceAsked = (): VoiceKind =>
  flag('scratch') ? 'SCRATCH' : 'final'

export function filmsAsked(): VoFilmId[] {
  const only = option('only')
  if (!only) return VO_FILM_IDS
  const films = VO_FILM_IDS.filter((film) => film === only)
  if (films.length === 0)
    throw new Error(`--only is one of ${VO_FILM_IDS.join(', ')}`)
  return films
}

export async function scriptOf(film: VoFilmId): Promise<ScriptLine[]> {
  const file = path.resolve('vo', `${VO_FILMS[film].script}.cs.md`)
  return parseScript(await readFile(file, 'utf8'))
}

/** Runs a command to its end; its own words are the error when it fails. */
export function run(main: () => Promise<void>) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
}
