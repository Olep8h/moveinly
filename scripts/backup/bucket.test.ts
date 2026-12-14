import { createHash } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { openBucket } from './bucket'

const settings = {
  endpoint: 'https://account.eu.r2.cloudflarestorage.com/',
  bucket: 'moveinly-backups',
  accessKeyId: 'id',
  secretAccessKey: 'secret',
  region: 'auto',
}

const listing = (keys: string[], next?: string) =>
  `<ListBucketResult>${keys.map((k) => `<Contents><Key>${k}</Key><Size>1</Size></Contents>`).join('')}` +
  `<IsTruncated>${next ? 'true' : 'false'}</IsTruncated>${next ? `<NextContinuationToken>${next}</NextContinuationToken>` : ''}</ListBucketResult>`

function answer(...responses: Response[]) {
  const calls: Request[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: Request) => {
      calls.push(input)
      return responses.shift() ?? new Response(null, { status: 500 })
    }),
  )
  return calls
}

afterEach(() => vi.unstubAllGlobals())

describe('openBucket', () => {
  it('lists every page, path-style', async () => {
    const calls = answer(
      new Response(listing(['a/1', 'a/2'], 'tok')),
      new Response(listing(['a/3'])),
    )
    const objects = await openBucket(settings).list()
    expect(objects.map((o) => o.key)).toEqual(['a/1', 'a/2', 'a/3'])
    expect(new URL(calls[0].url).pathname).toBe('/moveinly-backups')
    expect(new URL(calls[1].url).searchParams.get('continuation-token')).toBe(
      'tok',
    )
    expect(calls[0].headers.get('authorization')).toMatch(/^AWS4-HMAC-SHA256 /)
  })

  it('escapes each part of a key as the app does', async () => {
    const calls = answer(new Response(new Uint8Array([1, 2])))
    const body = await openBucket(settings).get('a%2Fb/0f8e')
    expect([...body]).toEqual([1, 2])
    expect(new URL(calls[0].url).pathname).toBe(
      '/moveinly-backups/a%252Fb/0f8e',
    )
  })

  it('writes only a new object, with its MD5', async () => {
    const calls = answer(new Response(null, { status: 200 }))
    const body = new Uint8Array([104, 105])
    await openBucket(settings).putNew('2026-12-13T0517Z/db.dump.age', body)
    const put = calls[0]
    expect(put.method).toBe('PUT')
    expect(put.headers.get('if-none-match')).toBe('*')
    expect(put.headers.get('content-md5')).toBe(
      createHash('md5').update(body).digest('base64'),
    )
  })

  it('says what failed without naming the key', async () => {
    answer(new Response(null, { status: 412 }))
    await expect(
      openBucket(settings).putNew('user-1/secret-key', new Uint8Array()),
    ).rejects.toThrow('An upload to moveinly-backups answered 412')
    answer(new Response(null, { status: 403 }))
    await expect(
      openBucket(settings).get('user-1/secret-key'),
    ).rejects.not.toThrow(/user-1/)
  })

  it('reads a size, and none for a missing object', async () => {
    answer(
      new Response(null, { status: 200, headers: { 'content-length': '42' } }),
      new Response(null, { status: 404 }),
    )
    const bucket = openBucket(settings)
    expect(await bucket.size('x/y')).toBe(42)
    expect(await bucket.size('x/z')).toBeNull()
  })
})
