import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { createProjectDatabase } from '#/features/projects/database'
import { KEPT_DAYS, keptPicturesOf, keptTurns } from './keptPictures'

const DAY = 24 * 60 * 60 * 1000
let n = 0
const databases: Array<ReturnType<typeof createProjectDatabase>> = []
const open = () => {
  const database = createProjectDatabase(`kept-pictures-${n++}`)
  databases.push(database)
  return database
}
afterEach(async () => {
  for (const database of databases.splice(0)) await database.delete()
})

const picture = (id: string) => ({
  id,
  data: new Uint8Array([1, 2, 3]).buffer,
  type: 'image/jpeg',
  name: 'plan.jpg',
  width: 3,
  height: 1,
  projectName: 'New flat',
  into: null,
})

describe('the kept pictures of readings', () => {
  it('keeps a picture as bytes for its account only', async () => {
    const database = open()
    let time = 1_000
    const ann = keptPicturesOf(database, 'ann', () => time)
    await ann.keep(picture('g1'))
    const kept = await ann.get('g1')
    expect(kept?.type).toBe('image/jpeg')
    expect(new Uint8Array(kept?.data ?? new ArrayBuffer(0))).toEqual(
      new Uint8Array([1, 2, 3]),
    )
    expect(await keptPicturesOf(database, 'bob').get('g1')).toBeNull()
    expect(await ann.ids()).toEqual(new Set(['g1']))
    time += 2 * DAY
    expect(await ann.get('g1')).not.toBeNull()
  })
  it('forgets a picture once its draft is used', async () => {
    const ann = keptPicturesOf(open(), 'ann')
    await ann.keep(picture('g1'))
    await ann.remove('g1')
    expect(await ann.get('g1')).toBeNull()
  })
  it('lets go of every picture of an account that leaves this browser, only its own', async () => {
    const database = open()
    const ann = keptPicturesOf(database, 'ann')
    const bob = keptPicturesOf(database, 'bob')
    await ann.keep(picture('a1'))
    await ann.keep(picture('a2'))
    await bob.keep(picture('b1'))
    expect(await ann.removeAll()).toBe(2)
    expect(await ann.ids()).toEqual(new Set())
    expect(await bob.ids()).toEqual(new Set(['b1']))
  })
  it('lets go of pictures older than the server keeps their answers', async () => {
    const database = open()
    let time = 0
    const ann = keptPicturesOf(database, 'ann', () => time)
    await ann.keep(picture('old'))
    time = 20 * DAY
    await ann.keep(picture('new'))
    time = (KEPT_DAYS + 1) * DAY
    expect(await ann.get('old')).toBeNull()
    expect(await ann.sweep()).toBe(1)
    expect(await ann.ids()).toEqual(new Set(['new']))
  })
  it('keeps the doors turned beside the picture, and only while it is there', async () => {
    const ann = keptPicturesOf(open(), 'ann')
    await ann.keep(picture('g1'))
    expect(keptTurns((await ann.get('g1'))?.turns)).toEqual({})
    await ann.keepTurns('g1', { 0: 1, 3: 0 })
    const kept = await ann.get('g1')
    expect(keptTurns(kept?.turns)).toEqual({ 0: 1, 3: 0 })
    expect(kept?.data.byteLength).toBe(3)
    await ann.remove('g1')
    await ann.keepTurns('g1', { 0: 2 })
    expect(await ann.get('g1')).toBeNull()
  })
  it('reads turns it cannot understand as none', () => {
    expect(keptTurns({ 0: 7 })).toEqual({})
    expect(keptTurns({ door: 1 })).toEqual({})
    expect(keptTurns('x')).toEqual({})
  })
})
