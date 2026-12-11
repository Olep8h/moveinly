// Postgres through Docker, for the restore check on the owner's Mac: a throwaway `postgres:18`
// server with its log turned off (`--log-driver none`), for a failed row is quoted in a server's log.
import { randomBytes } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { PSQL_FLAGS, restoreFailed } from './pgTools'
import type { ThrowawayServer } from './pgTools'
import { POSTGRES_IMAGE } from './settings'
import { PG_RESTORE_ARGS } from './sql'
import { BackupError, mustRun, run } from './tools'

export async function pullImage(): Promise<void> {
  await mustRun('Pulling the Postgres image', 'docker', [
    'pull',
    '--quiet',
    POSTGRES_IMAGE,
  ])
}

export async function startDockerServer(): Promise<ThrowawayServer> {
  const name = `moveinly-restore-${randomBytes(4).toString('hex')}`
  await mustRun('Starting a throwaway Postgres', 'docker', [
    'run',
    '--detach',
    '--rm',
    '--name',
    name,
    '--log-driver',
    'none',
    '-e',
    'POSTGRES_HOST_AUTH_METHOD=trust',
    POSTGRES_IMAGE,
  ])
  const client = ['exec', '-i', name]
  const target = ['-h', '127.0.0.1', '-U', 'postgres', '-d', 'postgres']
  const server: ThrowawayServer = {
    name,
    restore: async (file) => {
      const ran = await run(
        'docker',
        [...client, 'pg_restore', ...target, ...PG_RESTORE_ARGS],
        { inputFile: file },
      )
      if (ran.code !== 0) throw restoreFailed(ran)
    },
    query: async (what, script) => {
      const ran = await run(
        'docker',
        [...client, 'psql', ...target, ...PSQL_FLAGS, '-f', '-'],
        { input: script },
      )
      if (ran.code !== 0)
        throw new BackupError(`${what} failed (exit ${ran.code})`)
      return ran.stdout
    },
    stop: async () => {
      await run('docker', ['rm', '--force', name])
    },
  }
  // Over TCP: while the image sets itself up, its first server listens on the socket only.
  for (let attempt = 0; attempt < 60; attempt++) {
    const ready = await run('docker', [
      'exec',
      name,
      'pg_isready',
      '-q',
      '-h',
      '127.0.0.1',
      '-U',
      'postgres',
    ])
    if (ready.code === 0) return server
    await sleep(1000)
  }
  await server.stop()
  throw new BackupError('The throwaway Postgres did not start in 60 s')
}
