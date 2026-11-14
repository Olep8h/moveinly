import { beforeEach, describe, expect, it } from 'vitest'
import {
  MAX_UNDERLAY_IMAGE_BYTES,
  UNDERLAY_IMAGE_TYPES,
} from '#/features/editor/underlay/imageStore'
import {
  IMAGE_TYPES,
  MAX_IMAGES_PER_OWNER,
  MAX_IMAGE_BYTES,
  answerImageRequest,
  imageKey,
} from './api'
import type { ImageStorage } from './storage'

const APP = 'https://app.example'
const ID = '3f0e8c1a-6c1d-4b7e-9a52-0d6c1f2e4a10'
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])

let files: Map<string, { data: ArrayBuffer; type: string; name: string }>
let storage: ImageStorage

beforeEach(() => {
  files = new Map()
  storage = {
    put: (key, data, type, name) => {
      files.set(key, { data, type, name })
      return Promise.resolve()
    },
    get: (key) => {
      const file = files.get(key)
      return Promise.resolve(
        file
          ? {
              body: new Response(file.data).body,
              type: file.type,
              name: file.name,
              size: file.data.byteLength,
            }
          : null,
      )
    },
    has: (key) => Promise.resolve(files.has(key)),
    count: (prefix) =>
      Promise.resolve(
        [...files.keys()].filter((key) => key.startsWith(prefix)).length,
      ),
    removeAll: () => Promise.resolve(0),
  }
})

function ask(
  method: string,
  options: {
    userId?: string | null
    owner?: string | null
    id?: string
    body?: Uint8Array
    type?: string
    origin?: string | null
    name?: string
    storage?: ImageStorage | null
  } = {},
) {
  const headers = new Headers()
  const owner = options.owner === undefined ? 'ann' : options.owner
  if (owner !== null) headers.set('x-owner-id', owner)
  const origin = options.origin === undefined ? APP : options.origin
  if (origin !== null) headers.set('origin', origin)
  if (method === 'PUT') headers.set('content-type', options.type ?? 'image/png')
  if (options.name !== undefined) headers.set('x-image-name', options.name)
  const id = options.id ?? ID
  return answerImageRequest(
    new Request(`${APP}/api/images/${id}`, {
      method,
      headers,
      body:
        method === 'PUT'
          ? new Blob([new Uint8Array(options.body ?? PNG)])
          : undefined,
    }),
    id,
    {
      userId: options.userId === undefined ? 'ann' : options.userId,
      storage: options.storage === undefined ? storage : options.storage,
    },
  )
}

describe('answerImageRequest', () => {
  it('accepts the same kinds and sizes of image as the editor', () => {
    expect([...IMAGE_TYPES]).toEqual([...UNDERLAY_IMAGE_TYPES])
    expect(MAX_IMAGE_BYTES).toBe(MAX_UNDERLAY_IMAGE_BYTES)
  })

  it('stores an image under its owner and gives it back, to the owner only', async () => {
    const stored = await ask('PUT', { name: encodeURIComponent('plán 1.png') })
    expect(stored.status).toBe(201)
    expect([...files.keys()]).toEqual([imageKey('ann', ID)])

    const got = await ask('GET')
    expect(got.status).toBe(200)
    expect(got.headers.get('content-type')).toBe('image/png')
    expect(got.headers.get('x-image-name')).toBe(
      encodeURIComponent('plán 1.png'),
    )
    expect(got.headers.get('x-content-type-options')).toBe('nosniff')
    expect(got.headers.get('cache-control')).toContain('private')
    expect(new Uint8Array(await got.arrayBuffer())).toEqual(PNG)

    // Another account asking for the same id finds nothing: the key is theirs, not ann's.
    expect((await ask('GET', { userId: 'bob', owner: 'bob' })).status).toBe(404)
  })

  it('answers who is asking before anything else', async () => {
    expect((await ask('GET', { userId: null })).status).toBe(401)
    expect((await ask('PUT', { userId: null })).status).toBe(401)
    // Signed in as someone other than the account the browser is working for.
    expect((await ask('GET', { userId: 'bob' })).status).toBe(409)
    expect((await ask('PUT', { owner: null })).status).toBe(409)
    expect((await ask('GET', { storage: null })).status).toBe(503)
    expect(files.size).toBe(0)
  })

  it('takes only ids it could have made itself', async () => {
    expect((await ask('GET', { id: '../secrets' })).status).toBe(400)
    expect((await ask('PUT', { id: 'image-1' })).status).toBe(400)
  })

  it('refuses a write from another site', async () => {
    expect((await ask('PUT', { origin: 'https://evil.example' })).status).toBe(
      403,
    )
    expect((await ask('PUT', { origin: null })).status).toBe(403)
    expect(files.size).toBe(0)
  })

  it('refuses what is not an image of a kind it knows, whatever it says it is', async () => {
    expect((await ask('PUT', { type: 'image/svg+xml' })).status).toBe(415)
    expect((await ask('PUT', { type: 'text/html' })).status).toBe(415)
    const html = new TextEncoder().encode('<html><script>1</script></html>')
    expect((await ask('PUT', { body: html })).status).toBe(415)
    // A JPEG sent as a PNG.
    const jpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0,
    ])
    expect((await ask('PUT', { body: jpeg })).status).toBe(415)
    expect((await ask('PUT', { body: jpeg, type: 'image/jpeg' })).status).toBe(
      201,
    )
  })

  it('refuses an empty file and one that is too large', async () => {
    expect((await ask('PUT', { body: new Uint8Array(0) })).status).toBe(413)
    const large = new Uint8Array(MAX_IMAGE_BYTES + 1)
    large.set(PNG)
    expect((await ask('PUT', { body: large })).status).toBe(413)
  })

  it('never writes over an image it has: sending it again changes nothing', async () => {
    await ask('PUT')
    const other = new Uint8Array([...PNG, 7, 7, 7])
    expect((await ask('PUT', { body: other })).status).toBe(200)
    expect(files.get(imageKey('ann', ID))?.data.byteLength).toBe(PNG.length)
  })

  it('keeps an account under its limit of images', async () => {
    for (let index = 0; index < MAX_IMAGES_PER_OWNER; index++)
      files.set(`ann/${index}`, {
        data: PNG.buffer,
        type: 'image/png',
        name: '',
      })
    const refused = await ask('PUT')
    expect(refused.status).toBe(409)
    expect(await refused.json()).toEqual({ status: 'limit' })
    // Someone else's images do not count.
    expect((await ask('PUT', { userId: 'bob', owner: 'bob' })).status).toBe(201)
  })

  it('says "not now" when the storage fails, without its message', async () => {
    storage.get = () => Promise.reject(new Error('secret endpoint details'))
    const answer = await ask('GET')
    expect(answer.status).toBe(503)
    expect(await answer.text()).not.toContain('secret')
  })
})
