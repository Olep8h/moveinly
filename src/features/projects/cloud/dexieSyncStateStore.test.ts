import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createProjectDatabase } from '../database'
import { createDexieRepository } from '../dexieRepository'
import { createDexieSyncStateStore } from './dexieSyncStateStore'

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
})
