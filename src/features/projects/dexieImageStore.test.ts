import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createProjectDatabase } from './database'
import { createDexieImageStore } from './dexieImageStore'

const readSize = async () => ({ width: 800, height: 600 })

describe('plan images in IndexedDB', () => {
  it('keeps an image across store instances', async () => {
    const name = 'images-test'
    const first = createDexieImageStore(createProjectDatabase(name), {
      readSize,
    })
    const added = await first.add(
      new File(['plan'], 'plan.png', { type: 'image/png' }),
    )
    if (!added.ok) throw new Error('not stored')

    // A second store on the same database: what a reload of the page gets.
    const second = createDexieImageStore(createProjectDatabase(name), {
      readSize,
    })
    const read = await second.get(added.image.id)
    expect(read).toMatchObject({ name: 'plan.png', width: 800, height: 600 })
    expect(await read?.blob.text()).toBe('plan')

    // Removing only lets go of the image: the stored plan may still point at it until the next save.
    // The file itself is cleaned up later (see `sweepImages`).
    await second.remove(added.image.id)
    expect(await first.get(added.image.id)).not.toBeNull()
  })

  it('refuses what the editor does not accept', async () => {
    const store = createDexieImageStore(
      createProjectDatabase('images-refuse'),
      { readSize },
    )
    expect(
      await store.add(new File(['x'], 'plan.pdf', { type: 'application/pdf' })),
    ).toEqual({ ok: false, reason: 'unsupported-type' })
  })

  it('stores the bytes of the image, not a Blob, and still reads the older records', async () => {
    const database = createProjectDatabase('images-bytes')
    const store = createDexieImageStore(database, { readSize })
    const added = await store.add(
      new File(['plan'], 'plan.png', { type: 'image/png' }),
    )
    if (!added.ok) throw new Error('not stored')
    const record = await database.images.get(added.image.id)
    expect(record?.blob).toBeUndefined()
    expect(record?.type).toBe('image/png')
    expect(record?.data?.byteLength).toBe(4)
    expect((await store.get(added.image.id))?.blob.type).toBe('image/png')

    await database.images.put({
      id: 'old',
      blob: new Blob(['old'], { type: 'image/jpeg' }),
      name: 'old.jpg',
      width: 1,
      height: 1,
    })
    expect(await (await store.get('old'))?.blob.text()).toBe('old')
  })
})
