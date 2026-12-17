import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { getTaste, removeTaste, saveTaste } from './store'
import { tasteProfiles } from '#/db/schema'
import { PICKS_A, PICKS_B } from './answers.fixture'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

describe('taste store', () => {
  it('saves a profile and gives it back', async () => {
    const saved = await saveTaste(db, 'ann', PICKS_A)
    expect(saved.answers).toEqual(PICKS_A)
    expect(saved.profile.styles.scandinavian).toBe(1)
    expect(saved.updatedAt).toBeTypeOf('number')
    expect(await getTaste(db, 'ann')).toEqual(saved)
  })

  it('a second save replaces the first', async () => {
    await saveTaste(db, 'ann', PICKS_A)
    const second = await saveTaste(db, 'ann', PICKS_B)
    expect((await getTaste(db, 'ann'))?.answers).toEqual(PICKS_B)
    expect(second.profile.styles.classic).toBeGreaterThan(0)
    expect(await db.select().from(tasteProfiles)).toHaveLength(1)
  })

  it('keeps an answer of the first quiz as it was after the quiz changed', async () => {
    await saveTaste(db, 'ann', PICKS_A)
    const stored = await getTaste(db, 'ann')
    expect(stored?.profile.quizVersion).toBe(1)
    expect(stored?.profile.styles).not.toHaveProperty('modern')
  })

  it('another owner sees nothing', async () => {
    await saveTaste(db, 'ann', PICKS_A)
    expect(await getTaste(db, 'bob')).toBeNull()
  })

  it('remove deletes it, and removing nothing is fine', async () => {
    await saveTaste(db, 'ann', PICKS_A)
    await saveTaste(db, 'bob', PICKS_B)
    await removeTaste(db, 'ann')
    expect(await getTaste(db, 'ann')).toBeNull()
    expect(await getTaste(db, 'bob')).not.toBeNull()
    await expect(removeTaste(db, 'ann')).resolves.toBeUndefined()
  })
})
