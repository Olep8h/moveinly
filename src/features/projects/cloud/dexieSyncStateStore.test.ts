import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { createProjectDatabase } from '../database'
import { createDexieRepository } from '../dexieRepository'
import {
  createDexieSyncStateStore,
  watchSyncState,
} from './dexieSyncStateStore'
import type { SyncState } from './sync'

describe('sync states in IndexedDB', () => {
  it('keeps a state across a reopening of the database, beside the projects', async () => {
    const first = createProjectDatabase('sync-states')
    const project = await createDexieRepository(first).create({ name: 'Flat' })
    await createDexieSyncStateStore(first).put({
      id: project.id,
      ownerId: 'ann',
      revision: 3,
      syncedUpdatedAt: project.updatedAt,
      syncedName: 'Flat',
      conflict: { kind: 'deleted' },
    })
    first.close()

    const reopened = createProjectDatabase('sync-states')
    const states = createDexieSyncStateStore(reopened)
    expect(await states.get(project.id)).toMatchObject({
      revision: 3,
      conflict: { kind: 'deleted' },
    })
    expect(await states.all()).toHaveLength(1)
    expect((await createDexieRepository(reopened).list())[0].name).toBe('Flat')
    await states.delete(project.id)
    expect(await states.get(project.id)).toBeUndefined()
  })

  it('tells of a state when it changes, until it is asked to stop', async () => {
    const database = createProjectDatabase('sync-states-watched')
    const states = createDexieSyncStateStore(database)
    const state = (id: string, revision: number | null): SyncState => ({
      id,
      ownerId: 'ann',
      revision,
      syncedUpdatedAt: null,
      syncedName: null,
    })
    const heard: Array<number | null | undefined> = []
    const stop = watchSyncState(database, 'flat', (next) =>
      heard.push(next?.revision),
    )
    await vi.waitFor(() => expect(heard).toEqual([undefined]))
    await states.put(state('flat', null))
    await vi.waitFor(() => expect(heard.at(-1)).toBeNull())
    await states.put(state('another', 7))
    await states.put(state('flat', 1))
    await vi.waitFor(() => expect(heard.at(-1)).toBe(1))
    expect(heard).not.toContain(7)

    stop()
    const count = heard.length
    await states.put(state('flat', 2))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(heard).toHaveLength(count)
  })
})
