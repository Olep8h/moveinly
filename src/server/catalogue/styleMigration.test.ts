import { PGlite } from '@electric-sql/pglite'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { describe, expect, it } from 'vitest'

const privileges = (rows: unknown) =>
  (rows as { rows: Array<{ table_name: string; privilege_type: string }> }).rows
    .map((row) => `${row.table_name}:${row.privilege_type}`)
    .sort()

// Each test starts a database and runs every migration in its body, not in a hook: it gets the
// hooks' 30 s, not the default 5 s, which a loaded machine (several runs at once) went over.
describe(
  'migration 0006 (B6, step 3; Review Focus 5)',
  { timeout: 30_000 },
  () => {
    it('applies where the catalogue_writer role does not exist', async () => {
      const db = drizzle(new PGlite())
      await migrate(db, { migrationsFolder: './drizzle' })
      const roles = await db.execute(
        sql`select 1 from pg_roles where rolname = 'catalogue_writer'`,
      )
      expect((roles as { rows: unknown[] }).rows).toHaveLength(0)
    })

    it('grants the two style tables to catalogue_writer where it exists', async () => {
      const db = drizzle(new PGlite())
      await db.execute(sql`create role catalogue_writer`)
      await migrate(db, { migrationsFolder: './drizzle' })
      const granted = await db.execute(sql`
      select table_name, privilege_type from information_schema.role_table_grants
      where grantee = 'catalogue_writer'
    `)
      expect(privileges(granted)).toEqual(
        [
          'catalogue_style_scores:DELETE',
          'catalogue_style_scores:INSERT',
          'catalogue_style_scores:SELECT',
          'catalogue_style_scores:UPDATE',
          'catalogue_style_stats:DELETE',
          'catalogue_style_stats:INSERT',
          'catalogue_style_stats:SELECT',
          'catalogue_style_stats:UPDATE',
        ].sort(),
      )
    })
  },
)
