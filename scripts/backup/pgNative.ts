// Postgres 18's own tools (on the Mac Homebrew's postgresql@18, in the container the image's):
// pg_dump and psql against production, and a throwaway server in a temporary folder for the test
// restore and the restore check, its log thrown away (a failed row is quoted in a server's log).
import { randomBytes } from 'node:crypto'
import { mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PSQL_FLAGS, connectionOf, firstLine, restoreFailed } from './pgTools'
import type { ThrowawayServer } from './pgTools'
import { PG_DUMP_ARGS, PG_RESTORE_ARGS } from './sql'
import { BackupError, mustRun, run } from './tools'

export async function clientVersion(): Promise<string> {
  return (await mustRun('pg_dump --version', 'pg_dump', ['--version'])).stdout
}

function production(databaseUrl: string) {
  const { address, password } = connectionOf(databaseUrl)
  return { address, env: { ...process.env, PGPASSWORD: password } }
}

/** One query against production; the answer is names and numbers only (see sql.ts). */
export async function queryProduction(
  databaseUrl: string,
  what: string,
  sql: string,
): Promise<string> {
  const { address, env } = production(databaseUrl)
  const ran = await run('psql', [...PSQL_FLAGS, '-c', sql, address], { env })
  if (ran.code !== 0)
    throw new BackupError(
      `${what} failed (exit ${ran.code}): ${firstLine(ran)}`,
    )
  return ran.stdout
}

export async function dumpProduction(
  databaseUrl: string,
  file: string,
): Promise<void> {
  const { address, env } = production(databaseUrl)
  const ran = await run('pg_dump', [...PG_DUMP_ARGS, address], {
    outputFile: file,
    env,
  })
  if (ran.code !== 0)
    throw new BackupError(
      `pg_dump failed (exit ${ran.code}): ${firstLine(ran)}`,
    )
}

/** Postgres refuses to run as root: as root (the container), the server runs as `postgres`. */
const asPostgres = (command: string, args: string[]): [string, string[]] =>
  process.getuid?.() === 0
    ? ['gosu', ['postgres', command, ...args]]
    : [command, args]

export async function startNativeServer(): Promise<ThrowawayServer> {
  // Short names: macOS allows 103 bytes for a socket's path, and its temporary folder takes half.
  const base = join(tmpdir(), `pg-${randomBytes(4).toString('hex')}`)
  const data = join(base, 'data')
  const socket = join(base, 's')
  await mkdir(socket, { recursive: true, mode: 0o700 })
  if (process.getuid?.() === 0)
    await mustRun('chown', 'chown', ['-R', 'postgres:postgres', base])
  await mustRun(
    'initdb',
    ...asPostgres('initdb', [
      '-D',
      data,
      '-A',
      'trust',
      '-U',
      'postgres',
      // As production's encoding, whatever the computer's language is (launchd sets none).
      '--encoding=UTF8',
      '--locale=C',
      '--no-sync',
    ]),
  )
  await mustRun(
    'Starting a throwaway Postgres',
    ...asPostgres('pg_ctl', [
      '-D',
      data,
      '-l',
      '/dev/null',
      '-w',
      '-o',
      `-c listen_addresses='' -k '${socket}' -c fsync=off`,
      'start',
    ]),
  )
  const target = ['-h', socket, '-U', 'postgres', '-d', 'postgres']
  return {
    connection: `-h '${socket}' -U postgres`,
    restore: async (file) => {
      const ran = await run('pg_restore', [...target, ...PG_RESTORE_ARGS], {
        inputFile: file,
      })
      if (ran.code !== 0) throw restoreFailed(ran)
    },
    query: async (what, script) => {
      const ran = await run('psql', [...target, ...PSQL_FLAGS, '-f', '-'], {
        input: script,
      })
      if (ran.code !== 0)
        throw new BackupError(`${what} failed (exit ${ran.code})`)
      return ran.stdout
    },
    stop: async () => {
      await run(
        ...asPostgres('pg_ctl', ['-D', data, '-m', 'immediate', 'stop']),
      )
      await rm(base, { recursive: true, force: true })
    },
  }
}
