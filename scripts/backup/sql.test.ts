import { PGlite } from '@electric-sql/pglite'
import { describe, expect, it } from 'vitest'
import { parseRowCounts, parseTableNames } from './manifest'
import {
  PG_DUMP_ARGS,
  PG_RESTORE_ARGS,
  REFERENCED_IMAGES,
  ROW_COUNT_QUERIES,
  ROW_COUNTS_SCRIPT,
  TABLE_NAMES,
} from './sql'

async function database() {
  const db = new PGlite()
  await db.exec(`
    CREATE SCHEMA neon_auth;
    CREATE TABLE neon_auth."user" (id text PRIMARY KEY, email text);
    CREATE TABLE neon_auth.session (id text PRIMARY KEY);
    CREATE TABLE public.projects (id uuid PRIMARY KEY, owner_id text, plan jsonb, deleted_at timestamptz);
    CREATE TABLE public."Odd Name" (x int);
    INSERT INTO neon_auth."user" VALUES ('u1', 'secret@example.com'), ('u2', 'b@example.com');
    INSERT INTO public.projects VALUES
      ('00000000-0000-4000-8000-000000000001', 'u1', '{"underlay": {"imageId": "ABC"}}', NULL),
      ('00000000-0000-4000-8000-000000000002', 'u1', '{}', NULL),
      ('00000000-0000-4000-8000-000000000003', 'u2', '{"underlay": {"imageId": "def"}}', now());
    INSERT INTO public."Odd Name" VALUES (1), (2), (3);
  `)
  return db
}

/** The output psql gives with -At and a tab between fields. */
const unaligned = (rows: Array<Record<string, unknown>>) =>
  rows.map((row) => Object.values(row).join('\t')).join('\n')

describe('backup queries', () => {
  it('lists the tables, Postgres’s own left out', async () => {
    const db = await database()
    const { rows } = await db.query<Record<string, unknown>>(TABLE_NAMES)
    expect(parseTableNames(unaligned(rows))).toEqual([
      'neon_auth.session',
      'neon_auth.user',
      'public.Odd Name',
      'public.projects',
    ])
  })

  it('counts rows without reading them', async () => {
    const db = await database()
    const queries = await db.query<{ format: string }>(ROW_COUNT_QUERIES)
    let output = ''
    for (const { format } of queries.rows) {
      expect(format).toMatch(/^SELECT '[^']+', count\(\*\) FROM /)
      const { rows } = await db.query<Record<string, unknown>>(format)
      output += `${unaligned(rows)}\n`
    }
    expect(output).not.toContain('example.com')
    expect(parseRowCounts(output)).toEqual([
      { table: 'neon_auth.session', rows: 0 },
      { table: 'neon_auth.user', rows: 2 },
      { table: 'public.Odd Name', rows: 3 },
      { table: 'public.projects', rows: 3 },
    ])
    expect(ROW_COUNTS_SCRIPT.trimEnd().endsWith('\\gexec')).toBe(true)
  })

  it('lists the images live projects name', async () => {
    const db = await database()
    const { rows } = await db.query<Record<string, unknown>>(REFERENCED_IMAGES)
    expect(unaligned(rows)).toBe('u1\tABC')
  })

  it('keeps the rows of the catalogue and the sign-in service’s secrets out, never their tables', () => {
    expect(PG_DUMP_ARGS).toEqual(
      expect.arrayContaining([
        '--format=custom',
        '--no-owner',
        '--no-privileges',
        '--exclude-table-data=public.catalogue_*',
        '--exclude-table-data=neon_auth.session',
        '--exclude-table-data=neon_auth.verification',
        '--exclude-table-data=neon_auth.jwks',
        '--exclude-table-data=neon_auth.project_config',
      ]),
    )
    expect(PG_DUMP_ARGS.some((arg) => arg.startsWith('--exclude-table='))).toBe(
      false,
    )
    expect(PG_RESTORE_ARGS).toContain('--exit-on-error')
  })
})
