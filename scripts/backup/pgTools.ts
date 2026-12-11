// What the backup asks of Postgres's tools, in two ways: in the backup container the tools are
// its own (pgNative.ts); on the owner's Mac they run in Docker (pgDocker.ts). Messages that may
// quote a row (pg_restore's, a server log) are never told.
import { BackupError } from './tools'
import type { Ran } from './tools'

export const TAB = '\t'
export const PSQL_FLAGS = ['-X', '-At', '-F', TAB, '-v', 'ON_ERROR_STOP=1']

/** A throwaway server to restore a dump into and count its rows. */
export interface ThrowawayServer {
  /** Something to point a person at when it is kept (`--keep`). */
  name: string
  restore: (file: string) => Promise<void>
  /** Runs psql with this script on standard input; answers its output. */
  query: (what: string, script: string) => Promise<string>
  stop: () => Promise<void>
}

/**
 * The first line pg_dump or psql printed on failure: their own messages name an object or a
 * connection, never a row. A connection string they might quote is cut out.
 */
export function firstLine(ran: Ran): string {
  const line = ran.stderr.split('\n').find((l) => l.trim() !== '') ?? ''
  return line
    .replace(/postgres(ql)?:\/\/\S+/gi, '<connection string>')
    .slice(0, 300)
}

/** pg_restore failed: only how many lines it printed is told, for they may quote data. */
export function restoreFailed(ran: Ran): BackupError {
  const lines = ran.stderr.split('\n').filter((l) => l.trim() !== '').length
  return new BackupError(
    `pg_restore failed (exit ${ran.code}; ${lines} lines of messages, not shown: they may quote data)`,
  )
}
