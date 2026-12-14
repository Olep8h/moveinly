// The words of the recordings with their times, by faster-whisper (`vo/transcribe.py`) in a Python
// environment outside the repository.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'
import type { HeardWord } from '../../src/voice/pairing'

const exec = promisify(execFile)

const PYTHON =
  process.env.MOVEINLY_VO_PYTHON ??
  path.join(homedir(), '.moveinly-vo/venv/bin/python')

const heardSchema = z.array(
  z.object({
    file: z.string(),
    words: z.array(
      z.object({ text: z.string(), start: z.number(), end: z.number() }),
    ),
  }),
)

/** The environment's Python, or what to do when there is none. */
export function pythonAt(): string {
  if (!existsSync(PYTHON))
    throw new Error(
      `No Python at ${PYTHON}: set up faster-whisper once (video/vo/README.md)`,
    )
  return PYTHON
}

export async function transcribe(files: string[]): Promise<HeardWord[][]> {
  const { stdout } = await exec(
    pythonAt(),
    [path.resolve('vo/transcribe.py'), ...files],
    { maxBuffer: 16 * 1024 * 1024 },
  )
  const heard = heardSchema.parse(JSON.parse(stdout))
  return heard.map((each) => each.words)
}
