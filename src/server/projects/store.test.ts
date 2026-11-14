import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from '#/domain'
import {
  MAX_PROJECTS_PER_OWNER,
  getProject,
  listProjects,
  putProject,
  removeProject,
  renameProject,
} from './store'
import type { ProjectsDb } from './store'

const ID = '0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0a01'
const OTHER_ID = '0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0a02'
const plan = {
  ...createEmptyPlan(),
  rooms: [createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })],
}

let db: ProjectsDb

beforeEach(async () => {
  // A real Postgres in memory: what is tested here is SQL.
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

describe('putProject', () => {
  it('stores a new project at revision 1 and gives it back', async () => {
    const result = await putProject(db, 'ann', {
      id: ID,
      name: '  My flat  ',
      plan,
      baseRevision: null,
    })
    expect(result).toMatchObject({
      ok: true,
      project: { id: ID, name: 'My flat', revision: 1 },
    })
    const stored = await getProject(db, 'ann', ID)
    expect(stored?.plan).toEqual(plan)
    expect(stored?.updatedAt).toBeTypeOf('number')
  })

  it('accepts a write made from the current revision and counts up', async () => {
    await putProject(db, 'ann', {
      id: ID,
      name: 'Flat',
      plan,
      baseRevision: null,
    })
    const second = await putProject(db, 'ann', {
      id: ID,
      name: 'Flat 2',
      plan: createEmptyPlan(),
      baseRevision: 1,
    })
    expect(second).toMatchObject({
      ok: true,
      project: { revision: 2, name: 'Flat 2' },
    })
    expect((await getProject(db, 'ann', ID))?.plan.rooms).toEqual([])
  })

  it('refuses a write made from an older revision, and changes nothing', async () => {
    await putProject(db, 'ann', {
      id: ID,
      name: 'Flat',
      plan,
      baseRevision: null,
    })
    await putProject(db, 'ann', {
      id: ID,
      name: 'From the laptop',
      plan,
      baseRevision: 1,
    })
    const late = await putProject(db, 'ann', {
      id: ID,
      name: 'From the tablet',
      plan: createEmptyPlan(),
      baseRevision: 1,
    })
    expect(late).toMatchObject({
      ok: false,
      reason: 'conflict',
      current: { revision: 2, name: 'From the laptop' },
    })
    // A device that thinks the project is new, when it is not, is in conflict too.
    const again = await putProject(db, 'ann', {
      id: ID,
      name: 'New?',
      plan,
      baseRevision: null,
    })
    expect(again).toMatchObject({ ok: false, reason: 'conflict' })
    expect((await getProject(db, 'ann', ID))?.name).toBe('From the laptop')
  })

  it('does not store a plan it cannot read, or one that is too big', async () => {
    const broken = await putProject(db, 'ann', {
      id: ID,
      name: 'Flat',
      plan: { rooms: 'nonsense' },
      baseRevision: null,
    })
    expect(broken).toEqual({ ok: false, reason: 'invalid' })
    const huge = {
      ...plan,
      rooms: [{ ...plan.rooms[0], name: 'x'.repeat(2_100_000) }],
    }
    expect(
      await putProject(db, 'ann', {
        id: ID,
        name: 'Flat',
        plan: huge,
        baseRevision: null,
      }),
    ).toEqual({ ok: false, reason: 'too-large' })
    expect(
      await putProject(db, 'ann', {
        id: 'not-a-uuid',
        name: 'Flat',
        plan,
        baseRevision: null,
      }),
    ).toEqual({ ok: false, reason: 'invalid' })
    expect(await listProjects(db, 'ann')).toEqual([])
  })

  it('upgrades an older plan document on the way in', async () => {
    const old = { ...plan, schemaVersion: 3 }
    const result = await putProject(db, 'ann', {
      id: ID,
      name: 'Flat',
      plan: old,
      baseRevision: null,
    })
    expect(result.ok && result.project.plan.schemaVersion).toBe(4)
  })

  it('gives an empty name the name it had, or a default', async () => {
    const result = await putProject(db, 'ann', {
      id: ID,
      name: '   ',
      plan,
      baseRevision: null,
    })
    expect(result.ok && result.project.name).toBe('Untitled')
  })

  it('stops at the limit of projects for one owner', async () => {
    const id = (index: number) =>
      `0b7e1c1e-6d0b-4d0f-9d38-${String(index).padStart(12, '0')}`
    for (let index = 0; index < MAX_PROJECTS_PER_OWNER; index++)
      await putProject(db, 'ann', {
        id: id(index),
        name: `Flat ${index}`,
        plan: createEmptyPlan(),
        baseRevision: null,
      })
    expect(
      await putProject(db, 'ann', {
        id: id(999),
        name: 'One more',
        plan,
        baseRevision: null,
      }),
    ).toEqual({ ok: false, reason: 'limit' })
    // Writing to one she already has still works, and a deleted one makes room.
    expect(
      (
        await putProject(db, 'ann', {
          id: id(0),
          name: 'Flat 0',
          plan,
          baseRevision: 1,
        })
      ).ok,
    ).toBe(true)
    await removeProject(db, 'ann', id(1))
    expect(
      (
        await putProject(db, 'ann', {
          id: id(999),
          name: 'One more',
          plan,
          baseRevision: null,
        })
      ).ok,
    ).toBe(true)
  })
})

describe('whose project it is', () => {
  beforeEach(async () => {
    await putProject(db, 'ann', {
      id: ID,
      name: "Ann's flat",
      plan,
      baseRevision: null,
    })
    await putProject(db, 'bob', {
      id: OTHER_ID,
      name: "Bob's flat",
      plan,
      baseRevision: null,
    })
  })

  it('lists only the projects of the one who asks, newest first', async () => {
    await putProject(db, 'ann', {
      id: '0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0a03',
      name: 'Second',
      plan,
      baseRevision: null,
    })
    expect(
      (await listProjects(db, 'ann')).map((project) => project.name),
    ).toEqual(['Second', "Ann's flat"])
    expect(
      (await listProjects(db, 'bob')).map((project) => project.name),
    ).toEqual(["Bob's flat"])
  })

  it("treats someone else's project as one that does not exist", async () => {
    expect(await getProject(db, 'bob', ID)).toBeNull()
    expect(await renameProject(db, 'bob', ID, 'Mine now')).toBe(false)
    expect(await removeProject(db, 'bob', ID)).toBe(false)
    const taken = await putProject(db, 'bob', {
      id: ID,
      name: 'Mine now',
      plan: createEmptyPlan(),
      baseRevision: 1,
    })
    expect(taken).toEqual({ ok: false, reason: 'not-found' })
    expect(
      await putProject(db, 'bob', {
        id: ID,
        name: 'Mine now',
        plan,
        baseRevision: null,
      }),
    ).toEqual({ ok: false, reason: 'not-found' })
    expect((await getProject(db, 'ann', ID))?.name).toBe("Ann's flat")
  })

  it('renames, counting it as a change', async () => {
    expect(await renameProject(db, 'ann', ID, '  Home ')).toBe(true)
    expect(await getProject(db, 'ann', ID)).toMatchObject({
      name: 'Home',
      revision: 2,
    })
    expect(await renameProject(db, 'ann', ID, '  ')).toBe(false)
  })

  it('hides a deleted project, and does not bring it back by a late write', async () => {
    expect(await removeProject(db, 'ann', ID)).toBe(true)
    expect(await getProject(db, 'ann', ID)).toBeNull()
    expect(await listProjects(db, 'ann')).toEqual([])
    expect(await removeProject(db, 'ann', ID)).toBe(false)
    // Another device still has it open and saves: the project was deleted on purpose.
    expect(
      await putProject(db, 'ann', {
        id: ID,
        name: 'Flat',
        plan,
        baseRevision: 1,
      }),
    ).toEqual({ ok: false, reason: 'not-found' })
  })
})
