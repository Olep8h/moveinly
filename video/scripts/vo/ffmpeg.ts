// The ffmpeg that comes with Remotion (none is installed on the computer). It has few filters:
// `silencedetect`, `loudnorm`, `atrim`, `concat`, `aresample`, `aformat` are the ones used here.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const exec = promisify(execFile)

/** Runs ffmpeg and gives its log, where the measuring filters report. */
export async function ffmpeg(args: string[]): Promise<string> {
  const { stdout, stderr } = await exec(
    'pnpm',
    ['exec', 'remotion', 'ffmpeg', '-hide_banner', '-nostats', '-y', ...args],
    { maxBuffer: 64 * 1024 * 1024 },
  )
  return stdout + stderr
}

export async function secondsOf(file: string): Promise<number> {
  const { stdout } = await exec('pnpm', [
    'exec',
    'remotion',
    'ffprobe',
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'csv=p=0',
    file,
  ])
  const seconds = Number(stdout.trim().split('\n').at(-1))
  if (!Number.isFinite(seconds) || seconds <= 0)
    throw new Error(`${file} has no length`)
  return seconds
}
