import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { describe, expect, it } from 'vitest'
import { productEvents } from '#/db/schema'
import { noteSignUp } from './signUp'
import type { ProjectsDb } from '#/server/projects/store'

describe('noteSignUp', () => {
  it("writes the new account's signed_up at the moment of the sign-up", async () => {
    const database = drizzle(new PGlite())
    await migrate(database, { migrationsFolder: './drizzle' })
    const db: ProjectsDb = database
    const now = new Date('2026-12-04T09:30:00Z')
    await noteSignUp('user-7', { db, now })
    const rows = await db.select().from(productEvents)
    expect(rows).toMatchObject([
      { ownerId: 'user-7', name: 'signed_up', day: '2026-12-04' },
    ])
  })

  it('does nothing without a database', async () => {
    await expect(
      noteSignUp('user-7', { db: null, now: new Date() }),
    ).resolves.toBeUndefined()
  })
})
