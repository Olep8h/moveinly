import { afterEach, describe, expect, it, vi } from 'vitest'
import { remoteImagesOf } from './remoteImages'

const FILE = { data: new ArrayBuffer(4), type: 'image/png', name: 'plan.png' }
const answering = (status: number, name: string) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json({ status: name }, { status }))),
  )

afterEach(() => vi.unstubAllGlobals())

describe('remoteImagesOf', () => {
  it('tells a server without a storage from one that cannot be reached', async () => {
    answering(501, 'no-storage')
    expect(await remoteImagesOf('ann').put('image-1', FILE)).toBe('no-storage')
    // For a plan coming in, an image nobody keeps is an image that is not there.
    expect(await remoteImagesOf('ann').get('image-1')).toBeNull()

    answering(503, 'unavailable')
    await expect(remoteImagesOf('ann').put('image-1', FILE)).rejects.toThrow()
    await expect(remoteImagesOf('ann').get('image-1')).rejects.toThrow()
  })
})
