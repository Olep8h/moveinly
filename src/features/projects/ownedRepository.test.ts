import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { track } from '#/features/events/track'
import { createEmptyPlan } from '#/domain'
import { createMemorySyncStateStore } from './cloud/sync'
import { createProjectDatabase } from './database'
import { createDexieRepository } from './dexieRepository'
import {
  claimProjects,
  ownedRepository,
  projectsOfNobody,
} from './ownedRepository'
import type { SyncStateStore } from './cloud/sync'
import type { ProjectRepository } from './repository'

vi.mock('#/features/events/track', () => ({ track: vi.fn() }))

let databases = 0
let base: ProjectRepository
let states: SyncStateStore

beforeEach(() => {
  base = createDexieRepository(createProjectDatabase(`owned-${++databases}`))
  states = createMemorySyncStateStore()
  vi.mocked(track).mockClear()
})

const names = async (repository: ProjectRepository) =>
  (await repository.list()).map((project) => project.name).sort()

describe('a repository of one account', () => {
  it("lists the account's own projects only", async () => {
    const ann = ownedRepository(base, states, 'ann')
    const bob = ownedRepository(base, states, 'bob')
    await ann.create({ name: 'Karlín' })
    await bob.create({ name: 'Vinohrady' })
    await base.create({ name: 'Made before accounts' })

    expect(await names(ann)).toEqual(['Karlín'])
    expect(await names(bob)).toEqual(['Vinohrady'])
    expect(await base.list()).toHaveLength(3)
  })

  it('counts the funnel step for each project made, not for a copy or a change', async () => {
    const ann = ownedRepository(base, states, 'ann')
    const karlin = await ann.create({ name: 'Karlín' })
    expect(vi.mocked(track).mock.calls).toEqual([['project_created']])
    await ann.rename(karlin.id, 'Karlín 2')
    await ann.duplicate(karlin.id, 'Copy')
    expect(track).toHaveBeenCalledTimes(1)
  })

  it("does not open another account's project, nor one of nobody", async () => {
    const ann = ownedRepository(base, states, 'ann')
    const bob = ownedRepository(base, states, 'bob')
    const karlin = await ann.create({ name: 'Karlín' })
    const stray = await base.create({ name: 'Stray' })

    expect(await bob.get(karlin.id)).toBeNull()
    expect(await bob.getRaw(karlin.id)).toBeNull()
    expect(await ann.get(stray.id)).toBeNull()
    expect((await ann.get(karlin.id))?.name).toBe('Karlín')
  })

  it('makes a new project and a copy the account’s from their first moment', async () => {
    const ann = ownedRepository(base, states, 'ann')
    const karlin = await ann.create({ name: 'Karlín' })
    expect(await states.get(karlin.id)).toEqual({
      id: karlin.id,
      ownerId: 'ann',
      revision: null,
      syncedUpdatedAt: null,
      syncedName: null,
    })
    const copy = await ann.duplicate(karlin.id, 'Karlín 2')
    expect((await states.get(copy?.id ?? ''))?.ownerId).toBe('ann')
  })

  it("refuses to change or delete another account's project, or one of nobody", async () => {
    const ann = ownedRepository(base, states, 'ann')
    const bob = ownedRepository(base, states, 'bob')
    const karlin = await ann.create({ name: 'Karlín' })
    const stray = await base.create({ name: 'Stray' })

    await expect(bob.remove(karlin.id)).rejects.toThrow('not this account')
    await expect(bob.rename(karlin.id, 'Mine')).rejects.toThrow(
      'not this account',
    )
    await expect(
      bob.save({ ...karlin, name: 'Mine', plan: createEmptyPlan() }),
    ).rejects.toThrow('not this account')
    await expect(
      bob.replaceIfUnchanged(
        { ...karlin, name: 'Mine', plan: createEmptyPlan() },
        karlin.updatedAt,
      ),
    ).rejects.toThrow('not this account')
    await expect(ann.remove(stray.id)).rejects.toThrow('not this account')
    expect(await bob.duplicate(karlin.id, 'Mine')).toBeNull()

    expect((await base.get(karlin.id))?.name).toBe('Karlín')
    expect(await base.get(stray.id)).not.toBeNull()
    expect(await names(bob)).toEqual([])
  })

  it('changes and deletes its own projects', async () => {
    const ann = ownedRepository(base, states, 'ann')
    const karlin = await ann.create({ name: 'Karlín' })
    await ann.rename(karlin.id, 'Home')
    expect(await names(ann)).toEqual(['Home'])
    await ann.remove(karlin.id)
    expect(await base.get(karlin.id)).toBeNull()
  })

  it('keeps a project that was deleted under an open editor the account’s when the editor saves it again', async () => {
    const ann = ownedRepository(base, states, 'ann')
    const id = 'gone-meanwhile'
    await ann.save({
      id,
      name: 'Karlín',
      createdAt: 1,
      plan: createEmptyPlan(),
    })
    expect((await states.get(id))?.ownerId).toBe('ann')
    expect(await names(ann)).toEqual(['Karlín'])
  })

  // Review of 2026-11-30: deleted in another tab while the server could not be told, the
  // project was written back by the editor's autosave under a state marked removed; the sync then
  // told the server and dropped the state, and the project was nobody's.
  it('makes a project deleted here under an open editor the account’s again, as new, when the editor saves it', async () => {
    const ann = ownedRepository(base, states, 'ann')
    const karlin = await ann.create({ name: 'Karlín' })
    const state = await states.get(karlin.id)
    if (state) await states.put({ ...state, revision: 3, removed: true })
    await base.remove(karlin.id)

    await ann.save({ ...karlin, plan: createEmptyPlan() })

    expect(await states.get(karlin.id)).toEqual({
      id: karlin.id,
      ownerId: 'ann',
      revision: null,
      syncedUpdatedAt: null,
      syncedName: null,
    })
    expect(await names(ann)).toEqual(['Karlín'])
  })

  it('takes in a project new to this browser, the way the sync adopts one', async () => {
    const ann = ownedRepository(base, states, 'ann')
    const written = await ann.replaceIfUnchanged(
      {
        id: 'from-server',
        name: 'Karlín',
        createdAt: 1,
        plan: createEmptyPlan(),
      },
      null,
    )
    expect(written).not.toBeNull()
    expect((await base.get('from-server'))?.name).toBe('Karlín')
  })

  it('does not list a project deleted here and waiting to tell the server', async () => {
    const ann = ownedRepository(base, states, 'ann')
    const karlin = await ann.create({ name: 'Karlín' })
    const state = await states.get(karlin.id)
    if (state) await states.put({ ...state, revision: 1, removed: true })
    expect(await ann.list()).toEqual([])
  })
})

describe('projects of nobody', () => {
  it('are the ones with no sync state at all', async () => {
    const ann = ownedRepository(base, states, 'ann')
    await ann.create({ name: 'Karlín' })
    await base.create({ name: 'Stray' })
    expect((await projectsOfNobody(base, states)).map((p) => p.name)).toEqual([
      'Stray',
    ])
  })

  it('become an account’s when claimed, and nobody else’s', async () => {
    const ann = ownedRepository(base, states, 'ann')
    const bob = ownedRepository(base, states, 'bob')
    const stray = await base.create({ name: 'Stray' })
    const left = await base.create({ name: 'Left' })
    const karlin = await bob.create({ name: 'Karlín' })

    await claimProjects(states, [stray.id, karlin.id], 'ann')

    expect(await names(ann)).toEqual(['Stray'])
    // A project that already belongs to someone is not taken over.
    expect(await names(bob)).toEqual(['Karlín'])
    expect((await projectsOfNobody(base, states)).map((p) => p.id)).toEqual([
      left.id,
    ])
  })
})
