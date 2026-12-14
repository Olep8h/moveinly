// A small S3 client for the two buckets the backup touches: Neon's `plan-images` (read only) and
// the backup bucket in R2. Requests are signed with `aws4fetch`, as the app's own storage does.
// Errors name the operation and the status only: keys of plan images carry account ids.
import { createHash } from 'node:crypto'
import { AwsClient } from 'aws4fetch'
import { parseListing } from './listing'
import type { ListedObject } from './listing'

export interface BucketSettings {
  /** `https://…`, without the bucket (path-style addressing). */
  endpoint: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  region: string
}

export interface Bucket {
  list: (prefix?: string) => Promise<ListedObject[]>
  get: (key: string) => Promise<Uint8Array>
  /** Writes a new object; refuses to replace one (`If-None-Match: *`), and R2 checks the bytes by MD5. */
  putNew: (key: string, body: Uint8Array) => Promise<void>
  /** The object's size, or null when there is none. */
  size: (key: string) => Promise<number | null>
}

export class BucketError extends Error {
  constructor(what: string, status: number) {
    super(`${what} answered ${status}`)
    this.name = 'BucketError'
  }
}

export function openBucket(settings: BucketSettings): Bucket {
  const client = new AwsClient({
    accessKeyId: settings.accessKeyId,
    secretAccessKey: settings.secretAccessKey,
    region: settings.region,
    service: 's3',
    retries: 3,
  })
  const base = `${settings.endpoint.replace(/\/$/, '')}/${settings.bucket}`
  const address = (key: string) =>
    `${base}/${key.split('/').map(encodeURIComponent).join('/')}`
  const name = settings.bucket

  return {
    list: async (prefix = '') => {
      const objects: ListedObject[] = []
      let token: string | null = null
      do {
        const query = new URLSearchParams({ 'list-type': '2', prefix })
        if (token) query.set('continuation-token', token)
        const response = await client.fetch(`${base}?${query}`)
        if (!response.ok)
          throw new BucketError(`Listing ${name}`, response.status)
        const page = parseListing(await response.text())
        objects.push(...page.objects)
        token = page.next
      } while (token)
      return objects
    },

    get: async (key) => {
      const response = await client.fetch(address(key))
      if (!response.ok)
        throw new BucketError(`A download from ${name}`, response.status)
      return new Uint8Array(await response.arrayBuffer())
    },

    putNew: async (key, body) => {
      const response = await client.fetch(address(key), {
        method: 'PUT',
        // A copy on its own ArrayBuffer, as fetch's types want (a Buffer may share a pool).
        body: new Uint8Array(body),
        headers: {
          'content-type': 'application/octet-stream',
          'content-md5': createHash('md5').update(body).digest('base64'),
          'if-none-match': '*',
        },
      })
      if (!response.ok)
        throw new BucketError(`An upload to ${name}`, response.status)
    },

    size: async (key) => {
      const response = await client.fetch(address(key), { method: 'HEAD' })
      if (response.status === 404) return null
      if (!response.ok)
        throw new BucketError(`A size check in ${name}`, response.status)
      const length = Number(response.headers.get('content-length'))
      return Number.isSafeInteger(length) ? length : null
    },
  }
}
