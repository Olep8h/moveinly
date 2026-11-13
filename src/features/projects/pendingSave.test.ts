import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from '#/domain'
import { createPendingSaves, pendingImageIds } from './pendingSave'

/** The part of `localStorage` that is used. */
function memoryStorage() {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

describe('pending saves', () => {
  let storage: ReturnType<typeof memoryStorage>
  let pending: ReturnType<typeof createPendingSaves>
  const plan = {
    ...createEmptyPlan(),
    rooms: [createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })],
  }

  beforeEach(() => {
    storage = memoryStorage()
    pending = createPendingSaves(storage)
  })

  it('hands back what was put aside for a project, once it is newer than the stored copy', () => {
    pending.put('p1', { name: 'Flat', plan, at: 2000 })
    expect(pending.take('p1', 1000)).toEqual({ name: 'Flat', plan })
    // Taken: it is not offered twice.
    expect(pending.take('p1', 1000)).toBeNull()
  })

  it('ignores a snapshot older than what is stored', () => {
    pending.put('p1', { name: 'Flat', plan, at: 2000 })
    expect(pending.take('p1', 3000)).toBeNull()
    expect(storage.data.size).toBe(0)
  })

  it('keeps projects apart and forgets on request', () => {
    pending.put('p1', { name: 'One', plan, at: 2000 })
    pending.put('p2', { name: 'Two', plan, at: 2000 })
    pending.clear('p1')
    expect(pending.take('p1', 0)).toBeNull()
    expect(pending.take('p2', 0)?.name).toBe('Two')
  })

  it('ignores what is not a valid snapshot', () => {
    storage.setItem(
      'moveinly:pending:p1',
      '{"name":"x","plan":{"schemaVersion":999},"at":5}',
    )
    expect(pending.take('p1', 0)).toBeNull()
    storage.setItem('moveinly:pending:p1', 'not json')
    expect(pending.take('p1', 0)).toBeNull()
  })

  it('does not throw when the storage refuses', () => {
    const refusing = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('quota')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    const blocked = createPendingSaves(refusing)
    expect(() => blocked.put('p1', { name: 'Flat', plan, at: 1 })).not.toThrow()
    expect(blocked.take('p1', 0)).toBeNull()
    expect(() => blocked.clear('p1')).not.toThrow()
  })

  it('lists the plan images that work put aside still needs', () => {
    const underlay = {
      imageId: 'image-7',
      x: 0,
      y: 0,
      mmPerPixel: 10,
      opacity: 0.5,
      locked: true,
    }
    pending.put('p1', { name: 'One', plan: { ...plan, underlay }, at: 1 })
    pending.put('p2', { name: 'Two', plan, at: 1 })
    storage.setItem('something-else', '{"plan":{"underlay":{"imageId":"no"}}}')
    const keys = [...storage.data.keys()]
    expect(
      pendingImageIds({
        length: keys.length,
        key: (index) => keys[index] ?? null,
        getItem: storage.getItem,
      }),
    ).toEqual(['image-7'])
  })
})
