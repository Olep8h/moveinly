import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from '#/domain'
import { createProjectDatabase } from './database'
import { createDexieRepository } from './dexieRepository'
import type { PlanDocument } from '#/domain'

let databaseCount = 0
/** A repository on its own empty database, with a clock that advances one second per call. */
function setup() {
  const database = createProjectDatabase(`test-${++databaseCount}`)
  let time = 1_000_000
  const repository = createDexieRepository(database, {
    now: () => (time += 1000),
  })
  return { database, repository }
}

function planWithRoom(): PlanDocument {
  return {
    ...createEmptyPlan(),
    rooms: [createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })],
  }
}

describe('project repository in IndexedDB', () => {
  let context: ReturnType<typeof setup>
  beforeEach(() => {
    context = setup()
  })

  it('starts empty', async () => {
    expect(await context.repository.list()).toEqual([])
    expect(await context.repository.get('missing')).toBeNull()
  })

  it('creates a project with an empty plan and reads it back', async () => {
    const created = await context.repository.create({ name: '  My flat  ' })
    expect(created).toMatchObject({
      name: 'My flat',
      plan: createEmptyPlan(),
    })
    expect(created.createdAt).toBe(created.updatedAt)
    expect(await context.repository.get(created.id)).toEqual({
      ...created,
      problem: null,
    })
  })

  it('creates a project from a given plan', async () => {
    const plan = planWithRoom()
    const created = await context.repository.create({ name: 'Imported', plan })
    expect((await context.repository.get(created.id))?.plan).toEqual(plan)
  })

  it('saves a new plan and moves the project to the top of the list', async () => {
    const { repository } = context
    const first = await repository.create({ name: 'First' })
    const second = await repository.create({ name: 'Second' })
    expect((await repository.list()).map((p) => p.name)).toEqual([
      'Second',
      'First',
    ])

    const plan = planWithRoom()
    await repository.save({ ...first, plan })
    const listed = await repository.list()
    expect(listed.map((p) => p.name)).toEqual(['First', 'Second'])
    expect(listed[0].plan).toEqual(plan)
    expect(listed[0].updatedAt).toBeGreaterThan(second.updatedAt)
    expect(listed[0].createdAt).toBe(first.createdAt)
  })

  it('saves the name together with the plan', async () => {
    const { repository } = context
    const project = await repository.create({ name: 'Flat' })
    const plan = planWithRoom()
    await repository.save({ ...project, name: 'Flat 12', plan })
    expect(await repository.get(project.id)).toMatchObject({
      name: 'Flat 12',
      plan,
      problem: null,
    })
  })

  it('refuses to store a plan that could not be opened again, and keeps the last good one', async () => {
    const { repository } = context
    const project = await repository.create({
      name: 'Flat',
      plan: planWithRoom(),
    })
    const broken = { ...planWithRoom(), ceilingHeight: Number.NaN }
    await expect(
      repository.save({ ...project, plan: broken }),
    ).rejects.toThrow()
    expect((await repository.get(project.id))?.plan).toEqual(project.plan)
  })

  it('brings back a project that was deleted elsewhere while it was open', async () => {
    const { repository } = context
    const project = await repository.create({ name: 'Flat' })
    await repository.remove(project.id)
    await repository.save({ ...project, plan: planWithRoom() })
    expect((await repository.list()).map((p) => p.name)).toEqual(['Flat'])
  })

  it('renames, and keeps the old name when the new one is blank', async () => {
    const { repository } = context
    const project = await repository.create({ name: 'Flat' })
    await repository.rename(project.id, ' Our new home ')
    expect((await repository.get(project.id))?.name).toBe('Our new home')
    await repository.rename(project.id, '   ')
    expect((await repository.get(project.id))?.name).toBe('Our new home')

    // A rename is not a change to the plan: the project keeps its place in the list and its time.
    expect((await repository.get(project.id))?.updatedAt).toBe(
      project.updatedAt,
    )
  })

  it('removes a project together with its plan image', async () => {
    const { repository, database } = context
    await database.images.put({
      id: 'image-1',
      blob: new Blob(['x']),
      name: 'plan.png',
      width: 10,
      height: 10,
    })
    const plan: PlanDocument = {
      ...createEmptyPlan(),
      underlay: {
        imageId: 'image-1',
        x: 0,
        y: 0,
        mmPerPixel: 10,
        opacity: 0.5,
        locked: true,
      },
    }
    const project = await repository.create({ name: 'Flat', plan })
    await repository.remove(project.id)
    expect(await repository.list()).toEqual([])
    expect(await database.images.count()).toBe(0)
  })

  it('duplicates a project with its own copy of the plan image', async () => {
    const { repository, database } = context
    await database.images.put({
      id: 'image-1',
      blob: new Blob(['x']),
      name: 'plan.png',
      width: 10,
      height: 10,
    })
    const plan: PlanDocument = {
      ...planWithRoom(),
      underlay: {
        imageId: 'image-1',
        x: 0,
        y: 0,
        mmPerPixel: 10,
        opacity: 0.5,
        locked: true,
      },
    }
    const original = await repository.create({ name: 'Flat', plan })
    const copy = await repository.duplicate(original.id, 'Flat (copy)')
    if (!copy) throw new Error('not duplicated')

    expect(copy.id).not.toBe(original.id)
    expect(copy.name).toBe('Flat (copy)')
    expect(copy.plan.rooms).toEqual(plan.rooms)
    expect(copy.plan.underlay?.imageId).not.toBe('image-1')
    expect(await database.images.count()).toBe(2)
    // Deleting the copy leaves the original's image alone.
    await repository.remove(copy.id)
    expect(await database.images.get('image-1')).toBeDefined()
    expect(await repository.duplicate('missing', 'x')).toBeNull()
  })

  it('migrates a plan stored by an older version of the app', async () => {
    const { repository, database } = context
    const { structures: _structures, ...old } = createEmptyPlan()
    await database.projects.put({
      id: 'old',
      name: 'Old',
      createdAt: 1,
      updatedAt: 1,
      plan: { ...old, schemaVersion: 2 },
    })
    expect((await repository.get('old'))?.plan).toEqual(createEmptyPlan())
  })

  it('lists a project whose plan cannot be read, without its plan', async () => {
    const { repository, database } = context
    await database.projects.put({
      id: 'broken',
      name: 'Broken',
      createdAt: 1,
      updatedAt: 1,
      plan: { schemaVersion: 999 },
    })
    expect(await repository.list()).toEqual([
      {
        id: 'broken',
        name: 'Broken',
        createdAt: 1,
        updatedAt: 1,
        plan: null,
        problem: 'newer-version',
      },
    ])
  })

  it('tells a damaged plan from one made by a newer app, and hands out the raw data', async () => {
    const { repository, database } = context
    const raw = { ...createEmptyPlan(), ceilingHeight: -1 }
    await database.projects.put({
      id: 'damaged',
      name: 'Damaged',
      createdAt: 1,
      updatedAt: 1,
      plan: raw,
    })
    expect(await repository.get('damaged')).toMatchObject({
      plan: null,
      problem: 'damaged',
    })
    expect(await repository.getRaw('damaged')).toEqual({
      name: 'Damaged',
      plan: raw,
    })
    expect(await repository.getRaw('missing')).toBeNull()
  })

  it('removes plan images nothing points at any more, but not fresh ones', async () => {
    const { repository, database } = context
    const image = (id: string, addedAt: number) =>
      database.images.put({
        id,
        blob: new Blob(['x']),
        name: 'plan.png',
        width: 10,
        height: 10,
        addedAt,
      })
    await image('used', 0)
    await image('orphan', 0)
    // Just added: the plan that will point at it may not be saved yet.
    await image('fresh', 9_000_000)
    await repository.create({
      name: 'Flat',
      plan: {
        ...createEmptyPlan(),
        underlay: {
          imageId: 'used',
          x: 0,
          y: 0,
          mmPerPixel: 10,
          opacity: 0.5,
          locked: true,
        },
      },
    })
    // Unsaved work put aside for some project still points at this one.
    await image('pending', 0)
    expect(await repository.sweepImages(5_000_000, ['pending'])).toBe(1)
    expect((await database.images.toArray()).map((i) => i.id).sort()).toEqual([
      'fresh',
      'pending',
      'used',
    ])
  })
})
