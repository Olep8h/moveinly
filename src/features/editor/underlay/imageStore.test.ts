import { describe, expect, it } from 'vitest'
import { MAX_UNDERLAY_IMAGE_BYTES, createMemoryImageStore } from './imageStore'

const readSize = async () => ({ width: 800, height: 600 })
const png = (name = 'plan.png') => new File(['x'], name, { type: 'image/png' })

describe('memory image store', () => {
  it('stores an image with its size and name', async () => {
    const store = createMemoryImageStore(readSize)
    const result = await store.add(png())
    expect(result).toMatchObject({
      ok: true,
      image: { name: 'plan.png', width: 800, height: 600 },
    })
    if (!result.ok) return
    expect(await store.get(result.image.id)).toBe(result.image)
  })

  it('gives every image its own id', async () => {
    const store = createMemoryImageStore(readSize)
    const [a, b] = await Promise.all([store.add(png()), store.add(png())])
    expect(a.ok && b.ok && a.image.id !== b.image.id).toBe(true)
  })

  it('removes an image', async () => {
    const store = createMemoryImageStore(readSize)
    const result = await store.add(png())
    if (!result.ok) throw new Error('not stored')
    await store.remove(result.image.id)
    expect(await store.get(result.image.id)).toBeNull()
  })

  it.each(['image/gif', 'application/pdf', 'text/plain', ''])(
    'refuses type %j',
    async (type) => {
      const store = createMemoryImageStore(readSize)
      expect(await store.add(new File(['x'], 'file', { type }))).toEqual({
        ok: false,
        reason: 'unsupported-type',
      })
    },
  )

  it('refuses a file that is too large', async () => {
    const store = createMemoryImageStore(readSize)
    const big = new File(['x'], 'big.png', { type: 'image/png' })
    Object.defineProperty(big, 'size', { value: MAX_UNDERLAY_IMAGE_BYTES + 1 })
    expect(await store.add(big)).toEqual({ ok: false, reason: 'too-large' })
  })

  it('refuses an image with too many pixels', async () => {
    const store = createMemoryImageStore(async () => ({
      width: 20000,
      height: 10000,
    }))
    expect(await store.add(png())).toEqual({ ok: false, reason: 'too-large' })
  })

  it('refuses a file that cannot be decoded or has no size', async () => {
    const broken = createMemoryImageStore(async () => {
      throw new Error('bad image')
    })
    expect(await broken.add(png())).toEqual({ ok: false, reason: 'unreadable' })

    const empty = createMemoryImageStore(async () => ({
      width: 0,
      height: 600,
    }))
    expect(await empty.add(png())).toEqual({ ok: false, reason: 'unreadable' })
  })
})
