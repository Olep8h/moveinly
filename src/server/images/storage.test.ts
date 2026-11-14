import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IMAGE_BUCKET, createImageStorage } from './storage'

const ENDPOINT = 'https://storage.example'
/** A storage that speaks just enough of the S3 protocol, and refuses requests that are not signed. */
let objects: Map<string, { data: ArrayBuffer; type: string; name: string }>
let isDown: boolean

beforeEach(() => {
  objects = new Map()
  isDown = false
  vi.stubGlobal(
    'fetch',
    async (input: Request | string, init?: RequestInit) => {
      const request = new Request(input, init)
      if (isDown) return new Response('down', { status: 500 })
      if (!request.headers.get('authorization')?.startsWith('AWS4-HMAC-SHA256'))
        return new Response('unsigned', { status: 403 })
      const url = new URL(request.url)
      const root = `/${IMAGE_BUCKET}`
      if (url.pathname === root) {
        const prefix = url.searchParams.get('prefix') ?? ''
        const keys = [...objects.keys()].filter((key) => key.startsWith(prefix))
        return new Response(
          `<ListBucketResult>${keys
            .map(
              (key) =>
                `<Contents><Key>${key.replace(/&/g, '&amp;')}</Key></Contents>`,
            )
            .join('')}</ListBucketResult>`,
        )
      }
      const key = decodeURIComponent(url.pathname.slice(root.length + 1))
      const found = objects.get(key)
      switch (request.method) {
        case 'PUT':
          objects.set(key, {
            data: await request.arrayBuffer(),
            type: request.headers.get('content-type') ?? '',
            name: request.headers.get('x-amz-meta-name') ?? '',
          })
          return new Response(null, { status: 200 })
        case 'DELETE':
          objects.delete(key)
          return new Response(null, { status: 204 })
        default:
          if (!found) return new Response('none', { status: 404 })
          return new Response(request.method === 'HEAD' ? null : found.data, {
            headers: {
              'content-type': found.type,
              'x-amz-meta-name': found.name,
              'content-length': String(found.data.byteLength),
            },
          })
      }
    },
  )
})
afterEach(() => vi.unstubAllGlobals())

const storage = () =>
  createImageStorage({
    endpoint: `${ENDPOINT}/`,
    accessKeyId: 'key',
    secretAccessKey: 'secret',
    region: 'eu-central-1',
  })
const bytes = (...values: number[]) => new Uint8Array(values).buffer

describe('createImageStorage', () => {
  it('keeps a file with its type and name, and gives it back', async () => {
    await storage().put('ann/one', bytes(1, 2, 3), 'image/png', 'plan.png')
    const file = await storage().get('ann/one')
    expect(file).toMatchObject({ type: 'image/png', name: 'plan.png', size: 3 })
    expect(
      new Uint8Array(await new Response(file?.body).arrayBuffer()),
    ).toEqual(new Uint8Array([1, 2, 3]))
    expect(await storage().has('ann/one')).toBe(true)
  })

  it('knows a file that is not there from a storage that fails', async () => {
    expect(await storage().get('ann/none')).toBeNull()
    expect(await storage().has('ann/none')).toBe(false)
    isDown = true
    await expect(storage().get('ann/none')).rejects.toThrow()
    await expect(storage().has('ann/none')).rejects.toThrow()
    await expect(storage().count('ann/')).rejects.toThrow()
    await expect(
      storage().put('ann/one', bytes(1), 'image/png', ''),
    ).rejects.toThrow()
  })

  it('counts and removes the files of one owner only', async () => {
    await storage().put('ann/one', bytes(1), 'image/png', '')
    await storage().put('ann/two', bytes(1), 'image/png', '')
    await storage().put('bob/one', bytes(1), 'image/png', '')
    expect(await storage().count('ann/')).toBe(2)
    expect(await storage().removeAll('ann/')).toBe(2)
    expect([...objects.keys()]).toEqual(['bob/one'])
    expect(await storage().removeAll('ann/')).toBe(0)
  })
})
