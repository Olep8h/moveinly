import 'fake-indexeddb/auto'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from '#/domain'
import {
  MAX_PROJECTS_PER_OWNER,
  listProjects,
  putProject,
  removeProject,
} from '#/server/projects/store'
import { createProjectDatabase } from '../database'
import { createDexieRepository } from '../dexieRepository'
import { createMemorySyncStateStore, createProjectSync } from './sync'
import type { PlanDocument } from '#/domain'
import type { ProjectsDb } from '#/server/projects/store'
import type { RemoteProjects } from './sync'

let databases = 0
let ids = 0
let server: ProjectsDb
let isOnline: boolean

/** The account of one user, served by the real store; `isOnline` false makes every call fail like a dead network. */
function remoteFor(owner: string): RemoteProjects {
  const reach = <T>(call: () => Promise<T>) =>
    isOnline ? call() : Promise.reject(new Error('offline'))
  return {
    list: () => reach(() => listProjects(server, owner)),
    put: (input) => reach(() => putProject(server, owner, input)),
    remove: (id) => reach(() => removeProject(server, owner, id)),
  }
}

/** A browser of the user: its own local database, signed in to the same account. */
function device(owner = 'ann') {
  let time = 1_000_000 * (databases + 1)
  const local = createDexieRepository(
    createProjectDatabase(`sync-${++databases}`),
    {
      now: () => (time += 1000),
    },
  )
  const sync = createProjectSync({
    local,
    remote: remoteFor(owner),
    states: createMemorySyncStateStore(),
    newId: () => `0b7e1c1e-6d0b-4d0f-9d38-${String(++ids).padStart(12, '0')}`,
    copyName: (name) => `${name} (copy)`,
  })
  return { local, sync }
}

const withRoom = (width: number): PlanDocument => ({
  ...createEmptyPlan(),
  rooms: [createRectRoom({ x: 0, y: 0, width, depth: 3000 })],
})
/** The width of the room of a plan made with `withRoom`: two such plans differ in their ids. */
const widthOf = (plan: PlanDocument | null | undefined) =>
  plan?.rooms[0]?.points[1]?.x
const names = async (repository: {
  list: () => Promise<Array<{ name: string }>>
}) => (await repository.list()).map((project) => project.name).sort()

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  server = database
  isOnline = true
})

describe('project sync', () => {
  it('sends a new project to the account, and another device gets it', async () => {
    const laptop = device()
    const tablet = device()
    const flat = await laptop.local.create({
      name: 'Flat',
      plan: withRoom(4000),
    })
    expect(await laptop.sync.statusOf(flat.id)).toBe('local')
    expect(await laptop.sync.push(flat.id)).toBe('synced')
    expect(await laptop.sync.statusOf(flat.id)).toBe('synced')

    expect(await tablet.sync.pull()).toBe(true)
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(4000)
    expect(await tablet.sync.statusOf(flat.id)).toBe('synced')
    // Nothing changed: nothing is sent again.
    expect(await tablet.sync.push(flat.id)).toBe('synced')
    expect((await listProjects(server, 'ann'))[0].revision).toBe(1)
  })

  it('carries an edit from one device to the other', async () => {
    const laptop = device()
    const tablet = device()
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
    // A rename counts as a change too.
    await laptop.local.rename(flat.id, 'Home')
    expect(await laptop.sync.statusOf(flat.id)).toBe('pending')
    await laptop.sync.pull()
    await tablet.sync.pull()
    expect(await names(tablet.local)).toEqual(['Home'])
  })

  it('marks a conflict when both devices changed the project, and loses nothing either way', async () => {
    const laptop = device()
    const tablet = device()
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
    // Nothing was overwritten on either side.
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(6000)
    expect(widthOf((await listProjects(server, 'ann'))[0].plan)).toBe(5000)
    // And nothing more is sent until the user decides.
    expect(await tablet.sync.pull()).toBe(true)
    expect(widthOf((await listProjects(server, 'ann'))[0].plan)).toBe(5000)

    await tablet.sync.resolve(flat.id, 'keep-mine-as-copy')
    expect(await names(tablet.local)).toEqual(['Flat', 'Flat (copy)'])
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(5000)
    await tablet.sync.pull()
    const onServer = await listProjects(server, 'ann')
    expect(onServer.map((project) => project.name).sort()).toEqual([
      'Flat',
      'Flat (copy)',
    ])
    expect(
      widthOf(onServer.find((project) => project.name === 'Flat (copy)')?.plan),
    ).toBe(6000)
  })

  it("takes the server's version when the user says so", async () => {
    const laptop = device()
    const tablet = device()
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
    expect(await tablet.sync.conflictOf(flat.id)).toMatchObject({
      kind: 'changed',
    })
    await tablet.sync.resolve(flat.id, 'take-theirs')
    expect(widthOf((await tablet.local.get(flat.id))?.plan)).toBe(5000)
    expect(await tablet.sync.statusOf(flat.id)).toBe('synced')
    expect(await names(tablet.local)).toEqual(['Flat'])
  })

  it('removes a project deleted on another device, unless it was changed here', async () => {
    const laptop = device()
    const tablet = device()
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
    await tablet.sync.resolve(house.id, 'keep-mine-as-copy')
    expect(await names(tablet.local)).toEqual(['House (copy)'])
    await tablet.sync.pull()
    expect((await listProjects(server, 'ann')).map((p) => p.name)).toEqual([
      'House (copy)',
    ])
  })

  it('waits for the network: changes and deletions made offline arrive later', async () => {
    const laptop = device()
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
    expect(await laptop.sync.pull()).toBe(false)
    await laptop.sync.remove(house.id)
    expect(await laptop.sync.statusOf(flat.id)).toBe('pending')
    expect(await listProjects(server, 'ann')).toHaveLength(2)

    isOnline = true
    expect(await laptop.sync.pull()).toBe(true)
    const onServer = await listProjects(server, 'ann')
    expect(onServer.map((project) => project.name)).toEqual(['Flat'])
    expect(widthOf(onServer[0].plan)).toBe(5000)
    // The deleted project did not come back from the server.
    expect(await names(laptop.local)).toEqual(['Flat'])
  })

  it('moves the projects made before signing in into the account, up to its limit', async () => {
    const laptop = device()
    for (let index = 0; index < 3; index++)
      await laptop.local.create({ name: `Flat ${index}`, plan: withRoom(4000) })
    expect(await laptop.sync.pull()).toBe(true)
    expect(await listProjects(server, 'ann')).toHaveLength(3)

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
    // It stays in the browser, unharmed.
    expect((await laptop.local.get(tooMany.id))?.name).toBe('Too many')
  })

  it("keeps two users' projects apart", async () => {
    const ann = device('ann')
    const bob = device('bob')
    await ann.local.create({ name: "Ann's flat", plan: withRoom(4000) })
    await ann.sync.pull()
    await bob.sync.pull()
    expect(await names(bob.local)).toEqual([])
  })
})
