import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyPlan } from '#/domain'
import { createMemorySyncStateStore, createProjectSync } from './cloud/sync'
import { createProjectDatabase } from './database'
import { createDexieRepository } from './dexieRepository'
import { moveIntoAccount } from './moveProjects'
import { ownedRepository, projectsOfNobody } from './ownedRepository'
import type { RemoteProjects, SyncStateStore } from './cloud/sync'
import type { ProjectRepository } from './repository'

let databases = 0
let base: ProjectRepository
let states: SyncStateStore
/** The ids the account was sent. */
let sent: string[]

const remote: RemoteProjects = {
  list: () => Promise.resolve([]),
  get: () => Promise.resolve(null),
  put: (input) => {
    sent.push(input.id)
    return Promise.resolve({
      ok: true,
      project: {
        id: input.id,
        name: input.name,
        plan: createEmptyPlan(),
        revision: 1,
        createdAt: 1,
        updatedAt: 1,
      },
    })
  },
  remove: () => Promise.resolve('removed'),
}

const syncOf = (ownerId: string) =>
  createProjectSync({
    ownerId,
    local: ownedRepository(base, states, ownerId),
    remote,
    states,
    copyName: (name) => `${name} (copy)`,
  })

beforeEach(() => {
  base = createDexieRepository(createProjectDatabase(`move-${++databases}`))
  states = createMemorySyncStateStore()
  sent = []
})

describe('moving projects of nobody into an account', () => {
  it('makes the ticked ones the account’s and sends them', async () => {
    const karlin = await base.create({
      name: 'Karlín',
      plan: createEmptyPlan(),
    })
    const zizkov = await base.create({
      name: 'Žižkov',
      plan: createEmptyPlan(),
    })

    await moveIntoAccount({ states, sync: syncOf('ann') }, [karlin.id], 'ann')

    expect(sent).toEqual([karlin.id])
    expect(await states.get(karlin.id)).toMatchObject({
      ownerId: 'ann',
      revision: 1,
    })
    // The unticked one stays nobody's: it is not sent, and is asked about again later.
    expect((await projectsOfNobody(base, states)).map((p) => p.id)).toEqual([
      zizkov.id,
    ])
  })

  it('never sends a project of nobody without being asked', async () => {
    await base.create({ name: 'Karlín', plan: createEmptyPlan() })

    await syncOf('ann').pushAll()
    await syncOf('ann').pull()

    expect(sent).toEqual([])
  })

  it('does not take a project another account already holds', async () => {
    const bobs = await ownedRepository(base, states, 'bob').create({
      name: "Bob's",
      plan: createEmptyPlan(),
    })

    await moveIntoAccount({ states, sync: syncOf('ann') }, [bobs.id], 'ann')

    expect(sent).toEqual([])
    expect(await states.get(bobs.id)).toMatchObject({ ownerId: 'bob' })
  })
})
