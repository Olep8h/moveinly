import {
  CURRENT_SCHEMA_VERSION,
  createEmptyPlan,
  createRectRoom,
} from '#/domain'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  MAX_PROJECTS_PER_OWNER,
  getProject,
  listProjects,
  putProject,
  referencedImageIds,
  removeProject,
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
    expect(result.ok && result.project.plan.schemaVersion).toBe(
      CURRENT_SCHEMA_VERSION,
    )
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
    await removeProject(db, 'ann', id(1), 1)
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
  const live = async (owner: string) =>
    (await listProjects(db, owner)).filter((project) => !project.isDeleted)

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

  it('lists only the projects of the one who asks, newest first, without their plans', async () => {
    await putProject(db, 'ann', {
      id: '0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0a03',
      name: 'Second',
      plan,
      baseRevision: null,
    })
    const mine = await listProjects(db, 'ann')
    expect(mine.map((project) => project.name)).toEqual([
      'Second',
      "Ann's flat",
    ])
    expect(mine[0]).toEqual({
      id: '0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0a03',
      name: 'Second',
      revision: 1,
      updatedAt: expect.any(Number),
      isDeleted: false,
    })
    expect(
      (await listProjects(db, 'bob')).map((project) => project.name),
    ).toEqual(["Bob's flat"])
    expect(await listProjects(db, '')).toEqual([])
  })

  it("treats someone else's project as one that does not exist", async () => {
    expect(await getProject(db, 'bob', ID)).toBeNull()
    expect(await removeProject(db, 'bob', ID, 1)).toBe('not-found')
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
    // Also once Ann has deleted it: her deleted project is not Bob's to take.
    await removeProject(db, 'ann', ID, 1)
    expect(
      await putProject(db, 'bob', {
        id: ID,
        name: 'Mine now',
        plan,
        baseRevision: null,
      }),
    ).toEqual({ ok: false, reason: 'not-found' })
  })

  it('deletes only at the revision the caller had, and says so to other devices', async () => {
    await putProject(db, 'ann', {
      id: ID,
      name: 'Changed on the tablet',
      plan,
      baseRevision: 1,
    })
    // The laptop still has revision 1.
    expect(await removeProject(db, 'ann', ID, 1)).toBe('conflict')
    expect((await getProject(db, 'ann', ID))?.name).toBe(
      'Changed on the tablet',
    )
    expect(await removeProject(db, 'ann', ID, 2)).toBe('removed')
    expect(await getProject(db, 'ann', ID)).toBeNull()
    expect(await live('ann')).toEqual([])
    expect(await listProjects(db, 'ann')).toMatchObject([
      { id: ID, isDeleted: true },
    ])
    expect(await removeProject(db, 'ann', ID, 3)).toBe('not-found')
  })

  it('does not bring a deleted project back by a late write, but lets its owner make it again', async () => {
    await removeProject(db, 'ann', ID, 1)
    // Another device saves from the revision it had: the project was deleted on purpose.
    expect(
      await putProject(db, 'ann', {
        id: ID,
        name: 'Flat',
        plan,
        baseRevision: 1,
      }),
    ).toEqual({ ok: false, reason: 'not-found' })
    // The user chose to keep it after all: it is a new project to the server, under the old id.
    const again = await putProject(db, 'ann', {
      id: ID,
      name: 'Kept',
      plan,
      baseRevision: null,
    })
    expect(again).toMatchObject({
      ok: true,
      project: { name: 'Kept', revision: 3 },
    })
    expect(await live('ann')).toHaveLength(1)
  })

  it('refuses what the database could not keep, as invalid rather than as a failure', async () => {
    const nul = { ...plan, rooms: [{ ...plan.rooms[0], name: 'a\u0000b' }] }
    const id = '0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0a09'
    expect(
      await putProject(db, 'ann', {
        id,
        name: 'Flat',
        plan: nul,
        baseRevision: null,
      }),
    ).toEqual({ ok: false, reason: 'invalid' })
    expect(
      await putProject(db, 'ann', {
        id,
        name: 'Fl\ud800at',
        plan,
        baseRevision: null,
      }),
    ).toEqual({ ok: false, reason: 'invalid' })
    for (const baseRevision of [1.5, Number.NaN, 2 ** 40, 0])
      expect(
        await putProject(db, 'ann', {
          id: ID,
          name: 'Flat',
          plan,
          baseRevision,
        }),
      ).toEqual({ ok: false, reason: 'invalid' })
    expect(
      await putProject(db, '', { id, name: 'Flat', plan, baseRevision: null }),
    ).toEqual({ ok: false, reason: 'invalid' })
  })

  it('counts the size of a plan in bytes', async () => {
    // Under two million characters, over two million bytes.
    const czech = {
      ...plan,
      rooms: [{ ...plan.rooms[0], name: 'ž'.repeat(1_200_000) }],
    }
    const id = '0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0a0a'
    expect(
      await putProject(db, 'ann', {
        id,
        name: 'Flat',
        plan: czech,
        baseRevision: null,
      }),
    ).toEqual({ ok: false, reason: 'too-large' })
  })
})

describe('referencedImageIds', () => {
  it('lists the plan images of the live projects of one owner', async () => {
    const withImage = (imageId: string) => ({
      ...createEmptyPlan(),
      underlay: {
        imageId,
        x: 0,
        y: 0,
        mmPerPixel: 10,
        opacity: 1,
        locked: true,
      },
    })
    const id = (n: number) => `0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0b0${n}`
    const put = (owner: string, n: number, document: unknown) =>
      putProject(db, owner, {
        id: id(n),
        name: 'Flat',
        plan: document,
        baseRevision: null,
      })
    await put('ann', 1, withImage('Image-A'))
    await put('ann', 2, createEmptyPlan())
    await put('ann', 3, withImage('image-gone'))
    await put('bob', 4, withImage('image-bob'))
    await removeProject(db, 'ann', id(3), 1)
    expect(await referencedImageIds(db, 'ann')).toEqual(new Set(['image-a']))
    expect(await referencedImageIds(db, '')).toEqual(new Set())
  })
})
