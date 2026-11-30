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
import { finishSignOut, signOutStep, startSignOut } from './signOutFlow'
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
    rememberAccount: () => void calls.push('remember'),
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
  it('takes the projects out of this browser, forgets the account, then signs out', async () => {
    const flat = await inAccount('Karlín')

    expect(await startSignOut(work())).toEqual({ kind: 'signed-out' })
    expect(await base.get(flat.id)).toBeNull()
    expect(await states.get(flat.id)).toBeUndefined()
    expect(calls).toEqual(['forget', 'sign-out'])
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
    expect(calls).toEqual(['forget', 'sign-out'])
    expect(await base.get(flat.id)).toBeNull()
    expect(await states.get(flat.id)).toBeUndefined()
    expect(await base.get(draft.id)).not.toBeNull()
    expect(await states.get(draft.id)).toMatchObject({ ownerId: 'ann' })
  })

  it('says so when the sign-out request does not go through', async () => {
    await inAccount('Karlín')
    signOutAnswer = false

    expect(await startSignOut(work())).toEqual({ kind: 'failed' })
    // Still signed in: offline, the browser goes on as this account.
    expect(calls).toEqual(['forget', 'sign-out', 'remember'])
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
