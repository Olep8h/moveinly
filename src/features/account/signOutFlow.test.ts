import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyPlan } from '#/domain'
import {
  createMemorySyncStateStore,
  createProjectSync,
} from '#/features/projects/cloud/sync'
import { createProjectDatabase } from '#/features/projects/database'
import { createDexieRepository } from '#/features/projects/dexieRepository'
import { ownedRepository } from '#/features/projects/ownedRepository'
import {
  finishSignOut,
  signOutStep,
  startSignOut,
  unsentListOf,
} from './signOutFlow'
import type {
  RemoteProjects,
  SyncStateStore,
} from '#/features/projects/cloud/sync'
import type { ProjectRepository } from '#/features/projects/repository'
import type { SignOutWork } from './signOutFlow'

describe('signOutStep', () => {
  it('signs out when everything of the account is in it', () => {
    expect(signOutStep([])).toBe('sign-out')
  })

  it('asks when something has not reached the account', () => {
    expect(signOutStep(['p1'])).toBe('ask')
  })
})

/** A server that cannot be reached: nothing more gets into the account. */
const unreachable: RemoteProjects = {
  list: () => Promise.reject(new Error('offline')),
  get: () => Promise.reject(new Error('offline')),
  put: () => Promise.reject(new Error('offline')),
  remove: () => Promise.reject(new Error('offline')),
}

let databases = 0
let base: ProjectRepository
let states: SyncStateStore
let ann: ProjectRepository
let calls: string[]
let signOutAnswer: boolean

function work(): SignOutWork {
  return {
    sync: createProjectSync({
      ownerId: 'ann',
      local: ann,
      remote: unreachable,
      states,
      copyName: (name) => `${name} (copy)`,
    }),
    forgetAccount: () => void calls.push('forget'),
    removePictures: () => {
      calls.push('pictures')
      return Promise.resolve()
    },
    signOut: () => {
      calls.push('sign-out')
      return Promise.resolve(signOutAnswer)
    },
  }
}

/** A project of Ann's that the account has as it is here. */
async function inAccount(name: string) {
  const project = await ann.create({ name, plan: createEmptyPlan() })
  await states.put({
    id: project.id,
    ownerId: 'ann',
    revision: 1,
    syncedUpdatedAt: project.updatedAt,
    syncedName: project.name,
  })
  return project
}

beforeEach(() => {
  base = createDexieRepository(createProjectDatabase(`sign-out-${++databases}`))
  states = createMemorySyncStateStore()
  ann = ownedRepository(base, states, 'ann')
  calls = []
  signOutAnswer = true
})

describe('signing out', () => {
  it('signs out, then takes the projects out of this browser and forgets the account', async () => {
    const flat = await inAccount('Karlín')

    expect(await startSignOut(work())).toEqual({ kind: 'signed-out' })
    expect(await base.get(flat.id)).toBeNull()
    expect(await states.get(flat.id)).toBeUndefined()
    expect(calls).toEqual(['sign-out', 'pictures', 'forget'])
  })

  it('asks about a project the account does not have yet, and removes nothing before the answer', async () => {
    const flat = await inAccount('Karlín')
    const draft = await ann.create({ name: 'Draft', plan: createEmptyPlan() })

    expect(await startSignOut(work())).toEqual({
      kind: 'ask',
      unsent: [draft.id],
    })
    expect(await base.get(flat.id)).not.toBeNull()
    expect(await base.get(draft.id)).not.toBeNull()
    // Nothing is signed out until the person says so.
    expect(calls).toEqual([])
  })

  it('leaves every project in place when the person stays signed in', async () => {
    const flat = await inAccount('Karlín')
    const draft = await ann.create({ name: 'Draft', plan: createEmptyPlan() })
    const before = await states.all()

    // "Stay signed in" is no step at all: the question is all that happened.
    await startSignOut(work())

    expect((await ann.list()).map((project) => project.id).sort()).toEqual(
      [flat.id, draft.id].sort(),
    )
    expect(await states.all()).toEqual(before)
    expect(calls).toEqual([])
  })

  it("removes what the account has and keeps the unsent project as the account's when signing out anyway", async () => {
    const flat = await inAccount('Karlín')
    const draft = await ann.create({ name: 'Draft', plan: createEmptyPlan() })
    await startSignOut(work())

    expect(await finishSignOut(work())).toBe('signed-out')
    expect(calls).toEqual(['sign-out', 'pictures', 'forget'])
    expect(await base.get(flat.id)).toBeNull()
    expect(await states.get(flat.id)).toBeUndefined()
    expect(await base.get(draft.id)).not.toBeNull()
    expect(await states.get(draft.id)).toMatchObject({ ownerId: 'ann' })
  })

  // Offline, the request fails: the person is still signed in, so nothing of theirs may go
  // (review of 2026-11-30: the synced projects used to be removed before the request).
  it('removes nothing and keeps the account remembered when the sign-out request fails', async () => {
    const flat = await inAccount('Karlín')
    const before = await states.all()
    signOutAnswer = false

    expect(await startSignOut(work())).toEqual({ kind: 'failed' })
    expect(await base.get(flat.id)).not.toBeNull()
    expect(await states.all()).toEqual(before)
    expect(calls).toEqual(['sign-out'])
  })

  it('removes nothing when signing out anyway fails', async () => {
    const flat = await inAccount('Karlín')
    const draft = await ann.create({ name: 'Draft', plan: createEmptyPlan() })
    signOutAnswer = false

    expect(await finishSignOut(work())).toBe('failed')
    expect(await base.get(flat.id)).not.toBeNull()
    expect(await base.get(draft.id)).not.toBeNull()
    expect(calls).toEqual(['sign-out'])
  })

  it('keeps the account remembered when the removal after the sign-out fails, for the ended-session check', async () => {
    await inAccount('Karlín')
    const failing = work()
    failing.sync = {
      ...failing.sync,
      removeFromBrowser: () => Promise.reject(new Error('blocked')),
    }

    expect(await finishSignOut(failing)).toBe('signed-out')
    expect(calls).toEqual(['sign-out'])
  })

  it('keeps the account remembered when its kept plan pictures cannot be removed', async () => {
    await inAccount('Karlín')
    const failing = work()
    failing.removePictures = () => Promise.reject(new Error('blocked'))

    expect(await finishSignOut(failing)).toBe('signed-out')
    expect(calls).toEqual(['sign-out'])
  })

  it('leaves projects of nobody and of other accounts alone', async () => {
    const stray = await base.create({ name: 'Stray', plan: createEmptyPlan() })
    const bobs = await ownedRepository(base, states, 'bob').create({
      name: "Bob's",
      plan: createEmptyPlan(),
    })

    expect(await startSignOut(work())).toEqual({ kind: 'signed-out' })
    expect(await base.get(stray.id)).not.toBeNull()
    expect(await base.get(bobs.id)).not.toBeNull()
  })
})

describe('unsentListOf', () => {
  const flat = { id: 'a', name: 'Flat' }

  it('names the projects it can read', async () => {
    expect(
      await unsentListOf(['a'], async (id) => (id === 'a' ? flat : null)),
    ).toEqual({ projects: [flat], unnamed: 0 })
  })

  it('counts the ones it cannot read, gone or failing, instead of dropping them', async () => {
    expect(
      await unsentListOf(['a', 'b', 'c'], async (id) => {
        if (id === 'a') return flat
        if (id === 'b') return null
        throw new Error('IndexedDB')
      }),
    ).toEqual({ projects: [flat], unnamed: 2 })
  })
})
