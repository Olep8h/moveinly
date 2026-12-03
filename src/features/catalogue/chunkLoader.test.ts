import { describe, expect, it } from 'vitest'
import { chunkView, createChunkLoader } from './chunkLoader'

describe('createChunkLoader', () => {
  it('loads once and then has the value at hand', async () => {
    let calls = 0
    const loader = createChunkLoader(() => {
      calls += 1
      return Promise.resolve('panel')
    })
    expect(loader.loaded()).toBeNull()
    await Promise.all([loader.load(), loader.load()])
    expect(calls).toBe(1)
    expect(loader.loaded()).toBe('panel')
  })

  it('passes a failure on, and asks again on the next load', async () => {
    let isOnline = false
    const loader = createChunkLoader(() =>
      isOnline
        ? Promise.resolve('panel')
        : Promise.reject(new Error('offline')),
    )
    await expect(loader.load()).rejects.toThrow('offline')
    expect(loader.loaded()).toBeNull()
    isOnline = true
    await expect(loader.load()).resolves.toBe('panel')
  })
})

describe('chunkView', () => {
  it('says failed only while the chunk is wanted and not there', () => {
    expect(chunkView({ isWanted: true, value: null, failed: true })).toBe(
      'failed',
    )
    expect(chunkView({ isWanted: true, value: null, failed: false })).toBe(
      'loading',
    )
    expect(chunkView({ isWanted: true, value: 'x', failed: true })).toBe(
      'ready',
    )
    expect(chunkView({ isWanted: false, value: null, failed: true })).toBe(
      'closed',
    )
  })
})
