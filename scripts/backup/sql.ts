// What the job and the restore check ask Postgres, and the arguments of pg_dump and pg_restore.
// Every query answers names and numbers only, never a row's content.
import { DATA_LEFT_OUT } from './settings'

/** Schemas that are Postgres's own, never part of the backup. */
const SYSTEM_SCHEMAS = `n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg\\_%'`

/** Every table, `schema.table` a line, sorted. */
export const TABLE_NAMES = `SELECT n.nspname || '.' || c.relname AS name
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind IN ('r', 'p') AND ${SYSTEM_SCHEMAS}
ORDER BY 1`

/**
 * Gives one query per table, each answering `schema.table` and its row count; psql runs them
 * with `\gexec` (ROW_COUNTS_SCRIPT), so no data leaves the server, only the counts.
 */
export const ROW_COUNT_QUERIES = `SELECT format('SELECT %L, count(*) FROM %I.%I', n.nspname || '.' || c.relname, n.nspname, c.relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind IN ('r', 'p') AND ${SYSTEM_SCHEMAS}
ORDER BY n.nspname, c.relname`

/** For psql's standard input: `psql -X -At -F <TAB> -v ON_ERROR_STOP=1 -f -`. */
export const ROW_COUNTS_SCRIPT = `${ROW_COUNT_QUERIES} \\gexec\n`

/** The plan images the projects name: owner and image id, a tab between (restore check only). */
export const REFERENCED_IMAGES = `SELECT owner_id, plan->'underlay'->>'imageId'
FROM public.projects
WHERE deleted_at IS NULL AND plan->'underlay'->>'imageId' IS NOT NULL`

export const SERVER_VERSION = 'SHOW server_version_num'

/** The dump: custom format, no owners or grants (a restore makes its own roles). */
export const PG_DUMP_ARGS: readonly string[] = [
  '--format=custom',
  '--no-owner',
  '--no-privileges',
  ...DATA_LEFT_OUT.map((pattern) => `--exclude-table-data=${pattern}`),
]

/** Into an empty database; stops at the first error. */
export const PG_RESTORE_ARGS: readonly string[] = [
  '--no-owner',
  '--no-privileges',
  '--exit-on-error',
  '--single-transaction',
]
