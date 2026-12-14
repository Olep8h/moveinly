import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Bucket } from './bucket'
import { downloadImages, packImages, unpackImages } from './imagesArchive'

const ID = '0f8e2c1a-1b2c-4d5e-8f90-1234567890ab'
const folders: string[] = []
const folder = async () => {
  const dir = await mkdtemp(join(tmpdir(), 'backup-test-'))
  folders.push(dir)
  return dir
}
afterEach(async () => {
  await Promise.all(
    folders.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  )
})

function bucketOf(files: Record<string, number[]>): Bucket {
  return {
    list: async () =>
      Object.entries(files).map(([key, bytes]) => ({
        key,
        size: bytes.length,
      })),
    get: async (key) => new Uint8Array(files[key]),
    putNew: async () => {},
    size: async () => null,
  }
}

describe('the images archive', () => {
  it('copies the plan images, packs and unpacks them whole', async () => {
    const bucket = bucketOf({
      [`user-1/${ID}`]: [1, 2, 3],
      [`a%40b/${ID}`]: [4],
      [`feedback/${ID}`]: [9, 9],
    })
    const work = await folder()
    const entries = await downloadImages(bucket, join(work, 'images'))
    expect(entries.map((e) => e.key)).toEqual([`a%40b/${ID}`, `user-1/${ID}`])
    expect(entries[1]).toMatchObject({ size: 3 })

    await packImages(join(work, 'images'), entries, join(work, 'images.tar'))
    const unpacked = await unpackImages(
      join(work, 'images.tar'),
      join(await folder(), 'out'),
    )
    expect(unpacked).toEqual(entries)
  })

  it('packs an empty set', async () => {
    const work = await folder()
    await packImages(join(work, 'images'), [], join(work, 'images.tar'))
    expect(
      await unpackImages(join(work, 'images.tar'), join(work, 'out')),
    ).toEqual([])
  })

  it('refuses a key that is not a safe path', async () => {
    const bucket = bucketOf({ [`../${ID}`]: [1] })
    await expect(downloadImages(bucket, await folder())).rejects.toThrow(
      'A plan image has a key that cannot be a file name',
    )
  })
})
