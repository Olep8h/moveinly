// Running the tools the backup needs (docker, age, tar). Nothing a tool prints reaches the log by
// itself: its output is kept, and the caller decides what may be shown. Messages of our own errors
// are fixed sentences (BackupError), never a tool's output.
import { spawn } from 'node:child_process'
import { createReadStream, createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'

export class BackupError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupError'
  }
}

export interface Ran {
  code: number
  stdout: string
  /** Kept for the caller; printed only where it cannot hold data (see each use). */
  stderr: string
}

export interface RunOptions {
  /** A file given as standard input. */
  inputFile?: string
  /** Text given as standard input. */
  input?: string
  /** Standard output goes into this file instead of `stdout`. */
  outputFile?: string
  env?: NodeJS.ProcessEnv
}

const KEPT = 1_000_000

export function run(
  command: string,
  args: readonly string[],
  options: RunOptions = {},
): Promise<Ran> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      env: options.env ?? process.env,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    const keep = (text: string, more: Buffer) =>
      (text + more.toString()).slice(-KEPT)
    child.stderr.on('data', (chunk: Buffer) => (stderr = keep(stderr, chunk)))
    const output = options.outputFile
      ? pipeline(
          child.stdout,
          createWriteStream(options.outputFile, { mode: 0o600 }),
        )
      : new Promise<void>((done) => {
          child.stdout.on(
            'data',
            (chunk: Buffer) => (stdout = keep(stdout, chunk)),
          )
          child.stdout.on('end', done)
        })
    const input = options.inputFile
      ? pipeline(createReadStream(options.inputFile), child.stdin)
      : new Promise<void>((done) => {
          child.stdin.on('error', () => done())
          child.stdin.end(options.input ?? '', done)
        })
    child.on('error', reject)
    child.on('close', (code) => {
      // A tool that ends without reading all its input breaks the pipe: its exit code says enough.
      Promise.allSettled([input]).then(() =>
        output.then(() => resolve({ code: code ?? 1, stdout, stderr }), reject),
      )
    })
  })
}

/** Runs a tool that must succeed; on failure only `what` and the exit code are told. */
export async function mustRun(
  what: string,
  command: string,
  args: readonly string[],
  options?: RunOptions,
): Promise<Ran> {
  const ran = await run(command, args, options)
  if (ran.code !== 0) throw new BackupError(`${what} failed (exit ${ran.code})`)
  return ran
}

/** Lines of the job's log. Only fixed sentences, names of files of the backup, sizes and counts of tables. */
export const say = (line: string) => console.log(line)
