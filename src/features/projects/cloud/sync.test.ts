import 'fake-indexeddb/auto'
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
} from '#/server/projects/store'
import { createProjectDatabase } from '../database'
import { createDexieRepository } from '../dexieRepository'
import { ownedRepository, projectsOfNobody } from '../ownedRepository'
import { createDexieSyncStateStore } from './dexieSyncStateStore'
import { createImageSync } from './imageSync'
import { createProjectSync } from './sync'
import type { PlanDocument } from '#/domain'
import type { ProjectsDb } from '#/server/projects/store'
import type { ImageFile, RemoteImages } from './imageSync'
import type { RemoteProjects } from './sync'

let databases = 0
let server: ProjectsDb
let isOnline: boolean
/** Set to make the next answer of `put` get lost on its way back, after the server has acted. */
let loseNextAnswer: boolean

/** The account of one user, served by the real store; `isOnline` false makes every call fail like a dead network. */
function remoteFor(owner: string): RemoteProjects {
  const reach = <T>(call: () => Promise<T>) =>
    isOnline ? call() : Promise.reject(new Error('offline'))
  return {
    list: () => reach(() => listProjects(server, owner)),
    get: (id) => reach(() => getProject(server, owner, id)),
    put: (input) =>
      reach(async () => {
        const result = await putProject(server, owner, input)
        if (loseNextAnswer) {
          loseNextAnswer = false
          throw new Error('answer lost')
        }
        return result
      }),
    remove: (id, baseRevision) =>
      reach(() => removeProject(server, owner, id, baseRevision)),
  }
}

/** The plan images the accounts hold, by owner and id. */
let serverImages: Map<string, ImageFile>
/** Ids the server will not take (too large, say). */
let refusedImages: Set<string>
/** False for a server without a storage for images (the shared preview). */
let hasImageStorage = true

function remoteImagesFor(owner: string): RemoteImages {
  const reach = <T>(call: () => T) =>
    isOnline ? Promise.resolve(call()) : Promise.reject(new Error('offline'))
  return {
    put: (id, file) =>
      reach(() => {
        if (!hasImageStorage) return 'no-storage' as const
        if (refusedImages.has(id)) return 'refused' as const
        serverImages.set(`${owner}/${id}`, file)
        return 'ok' as const
      }),
    get: (id) => reach(() => serverImages.get(`${owner}/${id}`) ?? null),
  }
}

/**
 * A browser: its own local database. `local` is Ann's projects in it, `base` all of them;
 * `signIn` gives the sync of an account over that same database.
 */
function browser() {
  const database = createProjectDatabase(`sync-${++databases}`)
  const base = createDexieRepository(database)
  // The real store, in (fake) IndexedDB beside the projects.
  const states = createDexieSyncStateStore(database)
  const ownedBy = (owner: string) => ownedRepository(base, states, owner)
  const local = ownedBy('ann')
  const open = new Set<string>()
  const unsaved = new Set<string>()
  const signIn = (owner: string) =>
    createProjectSync({
      ownerId: owner,
      local: ownedBy(owner),
      remote: remoteFor(owner),
      states,
      images: createImageSync({
        ownerId: owner,
        database,
        remote: remoteImagesFor(owner),
        readSize: () => Promise.resolve({ width: 10, height: 10 }),
      }),
      copyName: (name) => `${name} (copy)`,
      isOpen: (id) => open.has(id),
      hasUnsavedWork: (id) => unsaved.has(id),
      forgetUnsavedWork: (id) => void unsaved.delete(id),
    })
  return {
    database,
    base,
    states,
    local,
    ownedBy,
    open,
    unsaved,
    signIn,
    sync: signIn('ann'),
  }
}

const withRoom = (width: number): PlanDocument => ({
  ...createEmptyPlan(),
  rooms: [createRectRoom({ x: 0, y: 0, width, depth: 3000 })],
})
/** The width of the room of a plan made with `withRoom`: two such plans differ in their ids. */
const widthOf = (plan: PlanDocument | null | undefined) =>
  plan?.rooms.at(0)?.points.at(1)?.x
const names = async (repository: {
  list: () => Promise<Array<{ name: string }>>
}) => (await repository.list()).map((project) => project.name).sort()
/** What the account holds: name and room width of every live project. */
const onServer = async (owner = 'ann') => {
  const live = (await listProjects(server, owner)).filter((p) => !p.isDeleted)
  const full = await Promise.all(
    live.map((p) => getProject(server, owner, p.id)),
  )
  return full
    .map((project) => `${project?.name}:${widthOf(project?.plan)}`)
    .sort()
}

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  server = database
  isOnline = true
  loseNextAnswer = false
  serverImages = new Map()
  refusedImages = new Set()
  hasImageStorage = true
})

describe('project sync', () => {
  it('sends a new project to the account, and another device gets it', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    expect(await laptop.sync.statusOf(flat.id)).toBe('local')
    expect(await laptop.sync.push(flat.id)).toBe('synced')
    expect(await laptop.sync.statusOf(flat.id)).toBe('synced')

    expect(await tablet.sync.pull()).toBe('done')
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(4000)
    expect(await tablet.sync.statusOf(flat.id)).toBe('synced')
    // Nothing changed: nothing is sent again.
    expect(await tablet.sync.push(flat.id)).toBe('synced')
    expect((await listProjects(server, 'ann'))[0].revision).toBe(1)
  })

  it('carries an edit and a rename from one device to the other', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.push(flat.id)
    await tablet.sync.pull()

    await tablet.local.save({ ...flat, plan: withRoom(5000) })
    expect(await tablet.sync.statusOf(flat.id)).toBe('pending')
    await tablet.sync.pull()
    await laptop.sync.pull()
    expect(widthOf((await laptop.local.get(flat.id))?.plan)).toBe(5000)
    await laptop.local.rename(flat.id, 'Home')
    expect(await laptop.sync.statusOf(flat.id)).toBe('pending')
    await laptop.sync.pull()
    await tablet.sync.pull()
    expect(await names(tablet.local)).toEqual(['Home'])
  })

  it('marks a conflict when both devices changed the project, and loses nothing either way', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.push(flat.id)
    await tablet.sync.pull()

    await laptop.local.save({ ...flat, plan: withRoom(5000) })
    await tablet.local.save({ ...flat, plan: withRoom(6000) })
    expect(await laptop.sync.push(flat.id)).toBe('synced')
    expect(await tablet.sync.push(flat.id)).toBe('conflict')
    expect(await tablet.sync.statusOf(flat.id)).toBe('conflict')
    // Nothing was overwritten on either side, and nothing more is sent until the user decides.
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(6000)
    expect(await tablet.sync.pull()).toBe('done')
    expect(await onServer()).toEqual(['Flat:5000'])

    expect(await tablet.sync.resolve(flat.id, 'keep-mine-as-copy')).toBe(true)
    expect(await names(tablet.local)).toEqual(['Flat', 'Flat (copy)'])
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(5000)
    await tablet.sync.pull()
    expect(await onServer()).toEqual(['Flat (copy):6000', 'Flat:5000'])
  })

  it("takes the server's version as it is now, when the user says so", async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.push(flat.id)
    await tablet.sync.pull()
    await laptop.local.save({ ...flat, plan: withRoom(5000) })
    await tablet.local.save({ ...flat, plan: withRoom(6000) })
    await laptop.sync.push(flat.id)
    // Found out while bringing in changes, not while sending.
    await tablet.sync.pull()
    expect(await tablet.sync.conflictOf(flat.id)).toEqual({ kind: 'changed' })
    // The laptop goes on working while the tablet's question waits.
    await laptop.local.save({ ...flat, plan: withRoom(5500) })
    await laptop.sync.push(flat.id)
    expect(await tablet.sync.resolve(flat.id, 'take-theirs')).toBe(true)
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(5500)
    expect(await tablet.sync.statusOf(flat.id)).toBe('synced')
    expect(await names(tablet.local)).toEqual(['Flat'])
    expect(await tablet.sync.resolve(flat.id, 'take-theirs')).toBe(false)
  })

  it('removes a project deleted on another device, unless it was changed here', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    const house = await laptop.local.create({
      name: 'House',
      plan: withRoom(7000),
    })
    await laptop.sync.pull()
    await tablet.sync.pull()

    await tablet.local.save({ ...house, plan: withRoom(8000) })
    await laptop.sync.remove(flat.id)
    await laptop.sync.remove(house.id)
    await tablet.sync.pull()
    expect(await tablet.local.get(flat.id)).toBeNull()
    // The changed one is not thrown away without asking.
    expect(await tablet.sync.conflictOf(house.id)).toEqual({ kind: 'deleted' })
    expect(await tablet.sync.resolve(house.id, 'keep-mine-as-copy')).toBe(true)
    expect(await names(tablet.local)).toEqual(['House (copy)'])
    await tablet.sync.pull()
    expect(await onServer()).toEqual(['House (copy):8000'])
  })

  it('does not delete on the server what another device has changed since', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await tablet.sync.pull()
    await tablet.local.save({ ...flat, plan: withRoom(6000) })
    await tablet.sync.pull()
    // The laptop still has the first revision, and deletes.
    await laptop.sync.remove(flat.id)
    expect(await onServer()).toEqual(['Flat:6000'])
    await tablet.sync.pull()
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(6000)
    // The laptop gets the newer version back with its next sync.
    await laptop.sync.pull()
    expect(widthOf((await laptop.local.get(flat.id))?.plan)).toBe(6000)
  })

  it('waits for the network: changes and deletions made offline arrive later', async () => {
    const laptop = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    const house = await laptop.local.create({
      name: 'House',
      plan: withRoom(7000),
    })
    await laptop.sync.pull()

    isOnline = false
    await laptop.local.save({ ...flat, plan: withRoom(5000) })
    expect(await laptop.sync.push(flat.id)).toBe('offline')
    expect(await laptop.sync.pull()).toBe('offline')
    await laptop.sync.remove(house.id)
    expect(await laptop.sync.statusOf(flat.id)).toBe('pending')
    isOnline = true
    expect(await onServer()).toEqual(['Flat:4000', 'House:7000'])

    expect(await laptop.sync.pull()).toBe('done')
    expect(await onServer()).toEqual(['Flat:5000'])
    // The deleted project did not come back from the server.
    expect(await names(laptop.local)).toEqual(['Flat'])
  })

  it('does not take its own write for a conflict when the answer was lost', async () => {
    const laptop = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    loseNextAnswer = true
    expect(await laptop.sync.push(flat.id)).toBe('offline')
    expect(await onServer()).toEqual(['Flat:4000'])
    expect(await laptop.sync.push(flat.id)).toBe('synced')
    // And the same when it is found out while bringing in changes.
    await laptop.local.save({ ...flat, plan: withRoom(5000) })
    loseNextAnswer = true
    await laptop.sync.push(flat.id)
    expect(await laptop.sync.pull()).toBe('done')
    expect(await laptop.sync.statusOf(flat.id)).toBe('synced')
    expect((await listProjects(server, 'ann'))[0].revision).toBe(2)
  })

  it("sends the account's new projects, up to its limit", async () => {
    const laptop = browser()
    for (let index = 0; index < 3; index++)
      await laptop.local.create({ name: `Flat ${index}`, plan: withRoom(4000) })
    expect(await laptop.sync.pull()).toBe('done')
    expect(await onServer()).toHaveLength(3)

    // The account is nearly full from elsewhere: one more fits, the next does not.
    for (let index = 3; index < MAX_PROJECTS_PER_OWNER - 1; index++)
      await putProject(server, 'ann', {
        id: `1b7e1c1e-6d0b-4d0f-9d38-${String(index).padStart(12, '0')}`,
        name: `Elsewhere ${index}`,
        plan: createEmptyPlan(),
        baseRevision: null,
      })
    const fits = await laptop.local.create({
      name: 'Fits',
      plan: withRoom(4000),
    })
    const tooMany = await laptop.local.create({
      name: 'Too many',
      plan: withRoom(4000),
    })
    expect(await laptop.sync.push(fits.id)).toBe('synced')
    expect(await laptop.sync.push(tooMany.id)).toBe('problem')
    expect(await laptop.sync.statusOf(tooMany.id)).toBe('problem')
    // It stays in the browser, unharmed, and goes up once there is room.
    expect((await laptop.local.get(tooMany.id))?.name).toBe('Too many')
    await laptop.sync.remove(fits.id)
    expect(await laptop.sync.push(tooMany.id)).toBe('synced')
  })

  it('does not let one project that cannot be sent hold up the others', async () => {
    const laptop = browser()
    await laptop.local.create({ name: 'Good', plan: withRoom(4000) })
    const bad = withRoom(5000)
    // A character the database cannot keep; the browser has no objection to it.
    await laptop.local.create({
      name: 'Bad',
      plan: { ...bad, rooms: [{ ...bad.rooms[0], name: 'a\u0000b' }] },
    })
    expect(await laptop.sync.pull()).toBe('done')
    expect(await onServer()).toEqual(['Good:4000'])
  })

  it('tells a pull that brought the whole account in but could not send from one that could not reach it', async () => {
    const laptop = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    expect(await laptop.sync.push(flat.id)).toBe('synced')

    const tablet = browser()
    await tablet.local.create({ name: 'Draft', plan: withRoom(3000) })
    // The account answers, but takes no writes now.
    const readOnly = createProjectSync({
      ownerId: 'ann',
      local: tablet.local,
      remote: {
        ...remoteFor('ann'),
        put: () => Promise.reject(new Error('unavailable')),
      },
      states: tablet.states,
      copyName: (name) => `${name} (copy)`,
      isOpen: () => false,
      hasUnsavedWork: () => false,
      forgetUnsavedWork: () => {},
    })
    expect(await readOnly.pull()).toBe('not-sent')
    expect(await names(tablet.local)).toEqual(['Draft', 'Flat'])

    isOnline = false
    expect(await readOnly.pull()).toBe('offline')
  })

  it("says the account's projects are in before it starts sending", async () => {
    const laptop = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    expect(await laptop.sync.push(flat.id)).toBe('synced')

    const tablet = browser()
    await tablet.local.create({ name: 'Draft', plan: withRoom(3000) })
    // A write that never gets an answer.
    const stuck = createProjectSync({
      ownerId: 'ann',
      local: tablet.local,
      remote: { ...remoteFor('ann'), put: () => new Promise(() => {}) },
      states: tablet.states,
      copyName: (name) => `${name} (copy)`,
      isOpen: () => false,
      hasUnsavedWork: () => false,
      forgetUnsavedWork: () => {},
    })
    const takenIn = await new Promise<boolean>((resolve) => {
      void stuck.pull({ onTakenIn: resolve })
    })
    expect(takenIn).toBe(true)
    expect(await names(tablet.local)).toEqual(['Draft', 'Flat'])
  })

  it('does not count a project this app cannot read as taken in', async () => {
    const tablet = browser()
    const id = '2c1d0a52-3c1b-4d8e-9a55-0b6f1c2d3e4f'
    // Written by a newer version of the app.
    const newer = createProjectSync({
      ownerId: 'ann',
      local: tablet.local,
      remote: {
        list: () =>
          Promise.resolve([
            { id, name: 'Newer', revision: 1, updatedAt: 1, isDeleted: false },
          ]),
        get: () =>
          Promise.resolve({
            id,
            name: 'Newer',
            plan: { schemaVersion: 99 } as unknown as PlanDocument,
            revision: 1,
            createdAt: 1,
            updatedAt: 1,
          }),
        put: () => Promise.reject(new Error('unavailable')),
        remove: () => Promise.reject(new Error('unavailable')),
      },
      states: tablet.states,
      copyName: (name) => `${name} (copy)`,
      isOpen: () => false,
      hasUnsavedWork: () => false,
      forgetUnsavedWork: () => {},
    })
    expect(await newer.bringIn()).toBe(false)
    // Not on a second try either, when the browser already holds a note of it.
    expect(await newer.bringIn()).toBe(false)
    let takenIn: boolean | null = null
    await newer.pull({
      onTakenIn: (isComplete) => {
        takenIn = isComplete
      },
    })
    expect(takenIn).toBe(false)
  })
})

describe('project sync: what must never happen', () => {
  it("keeps one account's projects out of another account signed in on the same browser", async () => {
    const shared = browser()
    const ann = shared.signIn('ann')
    const synced = await shared.local.create({
      name: "Ann's flat",
      plan: withRoom(4000),
    })
    await ann.pull()
    const draft = await shared.local.create({
      name: "Ann's draft",
      plan: withRoom(5000),
    })
    await putProject(server, 'bob', {
      id: '2b7e1c1e-6d0b-4d0f-9d38-000000000001',
      name: "Bob's flat",
      plan: withRoom(9000),
      baseRevision: null,
    })
    const statesBefore = await shared.states.all()

    const bob = shared.signIn('bob')
    expect(await bob.pull()).toBe('done')
    expect(await bob.pushAll()).toBe('done')
    expect(await bob.push(synced.id)).toBe('nothing-to-send')
    expect(await bob.push(draft.id)).toBe('nothing-to-send')
    await expect(bob.remove(synced.id)).rejects.toThrow('not this account')
    // Nothing of Ann's went to Bob, and Bob sees only his own.
    expect(await onServer('bob')).toEqual(["Bob's flat:9000"])
    expect(await names(shared.ownedBy('bob'))).toEqual(["Bob's flat"])
    // Ann's projects and what this browser knows of them are as they were, the draft unsent.
    expect(await names(shared.local)).toEqual(["Ann's draft", "Ann's flat"])
    for (const state of statesBefore)
      expect(await shared.states.get(state.id)).toEqual(state)
    expect(await onServer('ann')).toEqual(["Ann's flat:4000"])

    // Ann comes back: her draft goes up now.
    expect(await shared.signIn('ann').pull()).toBe('done')
    expect(await onServer('ann')).toEqual([
      "Ann's draft:5000",
      "Ann's flat:4000",
    ])
  })

  it('never sends a project of nobody', async () => {
    const laptop = browser()
    const stray = await laptop.base.create({
      name: 'Made before accounts',
      plan: withRoom(4000),
    })
    await laptop.local.create({ name: 'Mine', plan: withRoom(5000) })
    expect(await laptop.sync.pull()).toBe('done')
    expect(await laptop.sync.pushAll()).toBe('done')
    expect(await laptop.sync.push(stray.id)).toBe('nothing-to-send')
    expect(await onServer()).toEqual(['Mine:5000'])
    expect(await laptop.states.get(stray.id)).toBeUndefined()
    expect(await laptop.base.get(stray.id)).not.toBeNull()
  })

  it('does not take a project of the account over one of nobody under the same id', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    // The same project sits on the tablet without an owner (an old copy, say).
    await tablet.base.replaceIfUnchanged(
      { id: flat.id, name: 'Old copy', createdAt: 1, plan: withRoom(3000) },
      null,
    )
    expect(await tablet.sync.pull()).toBe('done')
    expect((await tablet.base.get(flat.id))?.name).toBe('Old copy')
    expect(await tablet.states.get(flat.id)).toBeUndefined()
  })

  it('counts a project open in another tab as open', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await tablet.sync.pull()
    await laptop.local.save({ ...flat, plan: withRoom(5000) })
    await laptop.sync.pull()
    // The answer comes from asking the browser, which takes a moment.
    const sync = createProjectSync({
      ownerId: 'ann',
      local: tablet.local,
      remote: remoteFor('ann'),
      states: createDexieSyncStateStore(tablet.database),
      copyName: (name) => `${name} (copy)`,
      isOpen: (id) => Promise.resolve(id === flat.id),
    })
    await sync.pull()
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(4000)
  })

  it('does not replace a project underneath an open editor', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await tablet.sync.pull()
    tablet.open.add(flat.id)
    await laptop.local.save({ ...flat, plan: withRoom(5000) })
    await laptop.sync.pull()

    await tablet.sync.pull()
    // Left alone: the editor still shows, and will save, what it has.
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(4000)
    // Its next save meets the newer revision: a conflict, not an overwrite.
    await tablet.local.save({ ...flat, plan: withRoom(4100) })
    expect(await tablet.sync.push(flat.id)).toBe('conflict')
    expect(await onServer()).toEqual(['Flat:5000'])
  })

  it('treats work put aside when a page was left as a change of its own', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await tablet.sync.pull()
    tablet.unsaved.add(flat.id)
    await laptop.local.save({ ...flat, plan: withRoom(5000) })
    await laptop.sync.pull()
    await tablet.sync.pull()
    expect(await tablet.sync.conflictOf(flat.id)).toEqual({ kind: 'changed' })
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(4000)
  })

  it('does not write over a save that lands while the server was being asked', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await tablet.sync.pull()
    await laptop.local.save({ ...flat, plan: withRoom(5000) })
    await laptop.sync.pull()

    // The tablet's editor saves in the very moment the newer version is being fetched.
    const slow = createProjectSync({
      ownerId: 'ann',
      local: tablet.local,
      states: createDexieSyncStateStore(tablet.database),
      copyName: (name) => `${name} (copy)`,
      remote: {
        ...remoteFor('ann'),
        get: async (id) => {
          const theirs = await getProject(server, 'ann', id)
          await tablet.local.save({ ...flat, plan: withRoom(7777) })
          return theirs
        },
      },
    })
    await slow.pull()
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(7777)
    expect(await slow.statusOf(flat.id)).not.toBe('synced')
    // Sent next, it is a conflict: both sides are still whole.
    expect(await slow.push(flat.id)).toBe('conflict')
    expect(await onServer()).toEqual(['Flat:5000'])
  })

  it('runs one thing at a time: two pushes of a new project are not a conflict', async () => {
    const laptop = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    expect(
      await Promise.all([laptop.sync.push(flat.id), laptop.sync.push(flat.id)]),
    ).toEqual(['synced', 'synced'])
    await Promise.all([laptop.sync.pull(), laptop.sync.pull()])
    expect(await laptop.sync.statusOf(flat.id)).toBe('synced')
  })

  it('tells the server of a deletion made while the project was on its way there', async () => {
    const laptop = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    const sync = createProjectSync({
      ownerId: 'ann',
      local: laptop.local,
      states: createDexieSyncStateStore(laptop.database),
      copyName: (name) => `${name} (copy)`,
      remote: {
        ...remoteFor('ann'),
        put: async (input) => {
          const result = await putProject(server, 'ann', input)
          // The user deletes the project before the answer is back.
          await laptop.local.remove(flat.id)
          return result
        },
      },
    })
    await sync.push(flat.id)
    await sync.pull()
    expect(await onServer()).toEqual([])
    expect(await names(laptop.local)).toEqual([])
  })

  it('keeps going past a project of the account that this version of the app cannot read', async () => {
    const laptop = browser()
    await laptop.local.create({ name: 'Mine', plan: withRoom(4000) })
    const sync = createProjectSync({
      ownerId: 'ann',
      local: laptop.local,
      states: createDexieSyncStateStore(laptop.database),
      copyName: (name) => `${name} (copy)`,
      remote: {
        ...remoteFor('ann'),
        list: async () => [
          {
            id: '3b7e1c1e-6d0b-4d0f-9d38-000000000001',
            name: 'From the future',
            revision: 4,
            updatedAt: 1,
            isDeleted: false,
          },
          ...(await listProjects(server, 'ann')),
        ],
        get: async (id) =>
          id.startsWith('3b7e')
            ? {
                id,
                name: 'From the future',
                revision: 4,
                createdAt: 1,
                updatedAt: 1,
                plan: {
                  ...createEmptyPlan(),
                  schemaVersion: 99,
                } as unknown as PlanDocument,
              }
            : getProject(server, 'ann', id),
      },
    })
    expect(await sync.pull()).toBe('done')
    expect(await onServer()).toEqual(['Mine:4000'])
    expect(await sync.statusOf('3b7e1c1e-6d0b-4d0f-9d38-000000000001')).toBe(
      'problem',
    )
    expect(await names(laptop.local)).toEqual(['Mine'])
  })

  it('keeps the plan image with the copy when a conflict is settled by keeping a copy', async () => {
    const laptop = browser()
    const tablet = browser()
    const plan: PlanDocument = {
      ...withRoom(4000),
      underlay: {
        imageId: 'image-1',
        x: 0,
        y: 0,
        mmPerPixel: 10,
        opacity: 0.5,
        locked: true,
      },
    }
    await tablet.database.images.add({
      id: 'image-1',
      name: 'plan.png',
      width: 10,
      height: 10,
      data: new ArrayBuffer(4),
      type: 'image/png',
    })
    const flat = await tablet.local.create({ name: 'Flat', plan })
    await tablet.sync.pull()
    await laptop.sync.pull()
    expect((await laptop.local.get(flat.id))?.plan?.underlay?.imageId).toBe(
      'image-1',
    )

    await tablet.local.save({
      ...flat,
      plan: { ...plan, rooms: withRoom(6000).rooms },
    })
    await laptop.sync.remove(flat.id)
    await tablet.sync.pull()
    expect(await tablet.sync.resolve(flat.id, 'keep-mine-as-copy')).toBe(true)
    const [copy] = await tablet.local.list()
    expect(copy.name).toBe('Flat (copy)')
    // The copy has an image of its own, which outlives the original.
    const imageId = copy.plan?.underlay?.imageId
    expect(imageId).toBeDefined()
    expect(imageId).not.toBe('image-1')
    expect(await tablet.database.images.get(imageId ?? '')).toBeDefined()
  })

  it('refuses to settle a conflict by a copy when there is nothing readable to copy', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await tablet.sync.pull()
    await laptop.local.save({ ...flat, plan: withRoom(5000) })
    await laptop.sync.pull()
    // The tablet's copy was written by a newer version of the app, and changed.
    await tablet.database.projects.update(flat.id, {
      plan: { schemaVersion: 99 },
      updatedAt: Date.now() + 5000,
    })
    await tablet.sync.pull()
    expect(await tablet.sync.conflictOf(flat.id)).toEqual({ kind: 'changed' })
    expect(await tablet.sync.resolve(flat.id, 'keep-mine-as-copy')).toBe(false)
    expect((await tablet.database.projects.get(flat.id))?.plan).toEqual({
      schemaVersion: 99,
    })
  })
})

describe('createProjectSync: plan images', () => {
  const underlay = (imageId: string) => ({
    imageId,
    x: 0,
    y: 0,
    mmPerPixel: 10,
    opacity: 0.5,
    locked: true,
  })
  const addImage = (device: ReturnType<typeof browser>, id: string) =>
    device.database.images.add({
      id,
      name: 'plan.png',
      width: 10,
      height: 10,
      data: new Uint8Array([1, 2, 3, 4]).buffer,
      type: 'image/png',
    })
  /** A project with a plan image, made on `device`. */
  const withImage = async (
    device: ReturnType<typeof browser>,
    id = 'image-1',
  ) => {
    await addImage(device, id)
    return device.local.create({
      name: 'Flat',
      plan: { ...withRoom(4000), underlay: underlay(id) },
    })
  }

  it('sends the image with the project, and another device gets both', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await withImage(laptop)
    await laptop.sync.pull()
    expect([...serverImages.keys()]).toEqual(['ann/image-1'])

    await tablet.sync.pull()
    expect((await tablet.local.get(flat.id))?.plan?.underlay).toEqual(
      underlay('image-1'),
    )
    const image = await tablet.database.images.get('image-1')
    expect(image).toMatchObject({
      name: 'plan.png',
      type: 'image/png',
      width: 10,
    })
    expect(new Uint8Array(image?.data ?? new ArrayBuffer(0))).toEqual(
      new Uint8Array([1, 2, 3, 4]),
    )
    expect(await tablet.sync.statusOf(flat.id)).toBe('synced')
  })

  it('sends an image once', async () => {
    const laptop = browser()
    const flat = await withImage(laptop)
    await laptop.sync.pull()
    serverImages.clear()
    await laptop.local.save({
      ...flat,
      plan: { ...withRoom(5000), underlay: underlay('image-1') },
    })
    await laptop.sync.pull()
    expect(serverImages.size).toBe(0)
    expect(await onServer()).toEqual(['Flat:5000'])
  })

  it('waits with the plan while its image cannot be sent', async () => {
    const laptop = browser()
    const flat = await withImage(laptop)
    isOnline = false
    expect(await laptop.sync.push(flat.id)).toBe('offline')
    isOnline = true
    expect(await onServer()).toEqual([])
    expect(await laptop.sync.push(flat.id)).toBe('synced')
    expect([...serverImages.keys()]).toEqual(['ann/image-1'])
  })

  it('sends the plan all the same when the server will not have its image, and offers the image once', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await withImage(laptop)
    refusedImages.add('image-1')
    expect(await laptop.sync.push(flat.id)).toBe('synced')
    expect(await laptop.sync.statusOf(flat.id)).toBe('synced')
    expect(await onServer()).toEqual(['Flat:4000'])
    // The server would take it now, but it is not offered again.
    refusedImages.clear()
    await laptop.local.save({
      ...flat,
      plan: { ...withRoom(5000), underlay: underlay('image-1') },
    })
    await laptop.sync.pull()
    expect(serverImages.size).toBe(0)
    // Another device gets the plan; the editor there opens it without the image.
    expect(await tablet.sync.pull()).toBe('done')
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(5000)
  })

  it('keeps a plan image that was never sent when the project changed elsewhere, without a conflict', async () => {
    const laptop = browser()
    const tablet = browser()
    // In step on both, as an earlier version of the app left it; the tablet has an image of its own.
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await tablet.sync.pull()
    await addImage(tablet, 'image-1')
    const state = await tablet.database.sync.get(flat.id)
    const mine = await tablet.local.get(flat.id)
    await tablet.local.save({
      id: flat.id,
      name: 'Flat',
      createdAt: flat.createdAt,
      plan: {
        ...(mine?.plan ?? withRoom(4000)),
        underlay: underlay('image-1'),
      },
    })
    if (state)
      await tablet.database.sync.put({
        ...state,
        syncedUpdatedAt: (await tablet.local.get(flat.id))?.updatedAt ?? null,
      })
    // The laptop changes the plan first.
    await laptop.local.save({ ...flat, plan: withRoom(6000) })
    await laptop.sync.pull()

    expect(await tablet.sync.pull()).toBe('done')
    expect(await tablet.sync.conflictOf(flat.id)).toBeNull()
    const merged = await tablet.local.get(flat.id)
    expect(widthOf(merged?.plan)).toBe(6000)
    expect(merged?.plan?.underlay?.imageId).toBe('image-1')
    // And the image and the reference to it have reached the account.
    expect([...serverImages.keys()]).toEqual(['ann/image-1'])
    await laptop.sync.pull()
    expect((await laptop.local.get(flat.id))?.plan?.underlay?.imageId).toBe(
      'image-1',
    )
  })

  it('makes no copy when a conflict cannot be settled yet because the image does not come through', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await tablet.sync.pull()
    await addImage(laptop, 'image-1')
    await laptop.local.save({
      ...flat,
      plan: { ...withRoom(6000), underlay: underlay('image-1') },
    })
    await laptop.sync.pull()
    await tablet.local.save({ ...flat, plan: withRoom(5000) })
    await tablet.sync.pull()
    expect(await tablet.sync.conflictOf(flat.id)).toEqual({ kind: 'changed' })

    const flaky = createProjectSync({
      ownerId: 'ann',
      local: tablet.local,
      remote: remoteFor('ann'),
      states: createDexieSyncStateStore(tablet.database),
      images: createImageSync({
        ownerId: 'ann',
        database: tablet.database,
        remote: {
          ...remoteImagesFor('ann'),
          get: () => Promise.reject(new Error('offline')),
        },
        readSize: () => Promise.resolve({ width: 10, height: 10 }),
      }),
      copyName: (name) => `${name} (copy)`,
    })
    expect(await flaky.resolve(flat.id, 'keep-mine-as-copy')).toBe(false)
    expect(await flaky.resolve(flat.id, 'keep-mine-as-copy')).toBe(false)
    expect(await names(tablet.local)).toEqual(['Flat'])
    expect(await tablet.sync.resolve(flat.id, 'keep-mine-as-copy')).toBe(true)
    expect(await names(tablet.local)).toEqual(['Flat', 'Flat (copy)'])
  })

  it('sends the image of a project that was in step before images travelled', async () => {
    const laptop = browser()
    const tablet = browser()
    // In step, as an earlier version of the app left it: the server's plan has no image.
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await addImage(laptop, 'image-1')
    const state = await laptop.database.sync.get(flat.id)
    await laptop.local.save({
      ...flat,
      plan: { ...withRoom(4000), underlay: underlay('image-1') },
    })
    await laptop.database.sync.put({
      ...(state ?? {
        id: flat.id,
        ownerId: 'ann',
        revision: 1,
        syncedName: 'Flat',
      }),
      syncedUpdatedAt: (await laptop.local.get(flat.id))?.updatedAt ?? null,
    })
    expect(await laptop.sync.statusOf(flat.id)).toBe('image-here')
    await laptop.sync.pull()
    expect(await laptop.sync.statusOf(flat.id)).toBe('synced')
    await tablet.sync.pull()
    expect(await tablet.database.images.get('image-1')).toBeDefined()
  })

  it("waits with the server's version while its image cannot be fetched", async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await tablet.sync.pull()
    await addImage(laptop, 'image-1')
    await laptop.local.save({
      ...flat,
      plan: { ...withRoom(6000), underlay: underlay('image-1') },
    })
    await laptop.sync.pull()

    // The tablet hears of the new version, but the image does not come through.
    const images = remoteImagesFor('ann')
    const flaky = createProjectSync({
      ownerId: 'ann',
      local: tablet.local,
      remote: remoteFor('ann'),
      states: createDexieSyncStateStore(tablet.database),
      images: createImageSync({
        ownerId: 'ann',
        database: tablet.database,
        remote: { ...images, get: () => Promise.reject(new Error('offline')) },
        readSize: () => Promise.resolve({ width: 10, height: 10 }),
      }),
      copyName: (name) => name,
    })
    expect(await flaky.pull()).toBe('offline')
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(4000)
    // Next time it does.
    expect(await tablet.sync.pull()).toBe('done')
    const mine = await tablet.local.get(flat.id)
    expect(widthOf(mine?.plan)).toBe(6000)
    expect(mine?.plan?.underlay?.imageId).toBe('image-1')
  })

  it('sends the plan to a server that keeps no images, and says the image stays here', async () => {
    hasImageStorage = false
    const laptop = browser()
    const tablet = browser()
    const flat = await withImage(laptop)
    expect(await laptop.sync.pull()).toBe('done')
    expect(await onServer()).toEqual(['Flat:4000'])
    expect(await laptop.sync.statusOf(flat.id)).toBe('image-here')

    // Nothing changed: the plan is not sent again at every sync.
    expect(await laptop.sync.pull()).toBe('done')
    expect((await listProjects(server, 'ann'))[0].revision).toBe(1)

    // The image is only here: signing out must not take it away unasked.
    expect(await laptop.sync.unsentProjects()).toEqual([flat.id])

    // Another device opens the plan without it.
    expect(await tablet.sync.pull()).toBe('done')
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(4000)

    // Once there is a storage, the image goes.
    hasImageStorage = true
    expect(await laptop.sync.pull()).toBe('done')
    expect([...serverImages.keys()]).toEqual(['ann/image-1'])
    expect(await laptop.sync.statusOf(flat.id)).toBe('synced')
  })

  it('takes the plan in when the server has lost its image', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await withImage(laptop)
    await laptop.sync.pull()
    serverImages.clear()
    expect(await tablet.sync.pull()).toBe('done')
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(4000)
  })

  it('lets a removed plan image go on the other device too', async () => {
    const laptop = browser()
    const tablet = browser()
    const flat = await withImage(laptop)
    await laptop.sync.pull()
    await tablet.sync.pull()
    await laptop.local.save({ ...flat, plan: withRoom(4000) })
    await laptop.sync.pull()
    await tablet.sync.pull()
    expect((await tablet.local.get(flat.id))?.plan?.underlay).toBeUndefined()
  })

  it('sends the image of a copy as an image of its own', async () => {
    const laptop = browser()
    const flat = await withImage(laptop)
    await laptop.sync.pull()
    const copy = await laptop.local.duplicate(flat.id, 'Copy')
    await laptop.sync.pull()
    const copyImage = copy?.plan.underlay?.imageId
    expect([...serverImages.keys()].sort()).toEqual(
      ['ann/image-1', `ann/${copyImage}`].sort(),
    )
  })

  it('keeps the images of two accounts apart', async () => {
    const laptop = browser()
    await withImage(laptop)
    await laptop.sync.pull()
    const bobs = browser()
    await bobs.signIn('bob').pull()
    expect(await bobs.database.images.count()).toBe(0)
  })
})

describe('a project deleted while an editor has it open (review of 2026-11-30)', () => {
  it('stays the account’s when the editor saves it after a deletion the server has not heard of', async () => {
    const laptop = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    isOnline = false
    // Deleted in one tab; the server cannot be told yet.
    await laptop.sync.remove(flat.id)
    expect(await laptop.local.get(flat.id)).toBeNull()
    // The editor in another tab still has it open, and saves.
    await laptop.local.save({ ...flat, plan: withRoom(5000) })
    isOnline = true

    await laptop.sync.pull()

    expect(await projectsOfNobody(laptop.base, laptop.states)).toEqual([])
    expect(await laptop.states.get(flat.id)).toMatchObject({ ownerId: 'ann' })
    expect(await names(laptop.local)).toEqual(['Flat'])
  })

  it('stays the account’s when the editor saves it while a project never sent is being deleted', async () => {
    const laptop = browser()
    const ann = laptop.ownedBy('ann')
    const draft = await ann.create({ name: 'Draft', plan: withRoom(4000) })
    // The editor's save lands between the removal of the project and of its state.
    const local = {
      ...ann,
      remove: async (id: string) => {
        await ann.remove(id)
        await ann.save({ ...draft, plan: withRoom(5000) })
      },
    }
    const sync = createProjectSync({
      ownerId: 'ann',
      local,
      remote: remoteFor('ann'),
      states: laptop.states,
      copyName: (name) => `${name} (copy)`,
    })

    await sync.remove(draft.id)

    expect(await projectsOfNobody(laptop.base, laptop.states)).toEqual([])
    expect(await laptop.states.get(draft.id)).toMatchObject({ ownerId: 'ann' })
    expect(await names(laptop.local)).toEqual(['Draft'])
  })
})

describe("removing an account's projects from this browser", () => {
  it('removes what the account has, and keeps and names what it does not', async () => {
    const laptop = browser()
    const tablet = browser()
    const synced = await laptop.local.create({
      name: 'Synced',
      plan: withRoom(4000),
    })
    const edited = await laptop.local.create({
      name: 'Edited',
      plan: withRoom(4000),
    })
    const inConflict = await laptop.local.create({
      name: 'In conflict',
      plan: withRoom(4000),
    })
    const withUnsavedWork = await laptop.local.create({
      name: 'Unsaved work',
      plan: withRoom(4000),
    })
    const open = await laptop.local.create({
      name: 'Open',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await tablet.sync.pull()
    await tablet.local.save({ ...inConflict, plan: withRoom(6000) })
    await tablet.sync.pull()
    await laptop.local.save({ ...inConflict, plan: withRoom(5000) })
    expect(await laptop.sync.push(inConflict.id)).toBe('conflict')
    await laptop.local.save({ ...edited, plan: withRoom(5000) })
    laptop.unsaved.add(withUnsavedWork.id)
    laptop.open.add(open.id)
    const neverSent = await laptop.local.create({
      name: 'Never sent',
      plan: withRoom(4000),
    })
    const stray = await laptop.base.create({
      name: 'Stray',
      plan: withRoom(4000),
    })
    const bobs = await laptop.ownedBy('bob').create({
      name: "Bob's",
      plan: withRoom(4000),
    })

    const result = await laptop.sync.removeFromBrowser({ keepUnsent: true })

    expect(result.removed).toEqual([synced.id])
    expect(result.unsent.sort()).toEqual(
      [
        edited.id,
        inConflict.id,
        withUnsavedWork.id,
        open.id,
        neverSent.id,
      ].sort(),
    )
    expect(await laptop.base.get(synced.id)).toBeNull()
    expect(await laptop.states.get(synced.id)).toBeUndefined()
    // What is kept is still the account's, with all it knew.
    expect(await names(laptop.local)).toEqual([
      'Edited',
      'In conflict',
      'Never sent',
      'Open',
      'Unsaved work',
    ])
    expect(await laptop.sync.conflictOf(inConflict.id)).toEqual({
      kind: 'changed',
    })
    expect(laptop.unsaved.has(withUnsavedWork.id)).toBe(true)
    // Nobody's and another account's are not touched.
    expect(await laptop.base.get(stray.id)).not.toBeNull()
    expect(await names(laptop.ownedBy('bob'))).toEqual(["Bob's"])
    expect(await laptop.states.get(bobs.id)).toMatchObject({ ownerId: 'bob' })
    // The account itself is as it was.
    expect(await onServer()).toEqual([
      'Edited:4000',
      'In conflict:6000',
      'Open:4000',
      'Synced:4000',
      'Unsaved work:4000',
    ])
  })

  it('names what the account does not have without removing anything', async () => {
    const laptop = browser()
    const synced = await laptop.local.create({
      name: 'Synced',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    const draft = await laptop.local.create({
      name: 'Draft',
      plan: withRoom(4000),
    })
    await laptop.base.create({ name: 'Stray', plan: withRoom(4000) })

    expect(await laptop.sync.unsentProjects()).toEqual([draft.id])
    expect(await laptop.base.get(synced.id)).not.toBeNull()
    expect(await laptop.states.get(synced.id)).toMatchObject({ ownerId: 'ann' })
    expect(await names(laptop.local)).toEqual(['Draft', 'Synced'])
  })

  it('brings the removed projects back at the next sign-in', async () => {
    const laptop = browser()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    await laptop.sync.removeFromBrowser({ keepUnsent: true })
    expect(await laptop.base.list()).toEqual([])
    expect(await laptop.signIn('ann').pull()).toBe('done')
    expect(widthOf((await laptop.local.get(flat.id))?.plan)).toBe(4000)
  })

  it('removes everything of the account, unsent work too, when told to', async () => {
    const laptop = browser()
    await laptop.local.create({ name: 'Synced', plan: withRoom(4000) })
    await laptop.sync.pull()
    const draft = await laptop.local.create({
      name: 'Draft',
      plan: withRoom(4000),
    })
    laptop.unsaved.add(draft.id)
    // Deleted offline: the server has not heard of it yet.
    const gone = await laptop.local.create({
      name: 'Gone',
      plan: withRoom(4000),
    })
    await laptop.sync.pull()
    isOnline = false
    await laptop.sync.remove(gone.id)
    expect(await laptop.states.get(gone.id)).toMatchObject({ removed: true })
    const stray = await laptop.base.create({
      name: 'Stray',
      plan: withRoom(4000),
    })

    const result = await laptop.sync.removeFromBrowser({ keepUnsent: false })

    expect(result.unsent).toEqual([draft.id])
    expect(result.removed).toHaveLength(2)
    expect(await laptop.local.list()).toEqual([])
    expect(await laptop.states.all()).toEqual([])
    expect(laptop.unsaved.has(draft.id)).toBe(false)
    expect(await laptop.base.get(stray.id)).not.toBeNull()
  })
})
