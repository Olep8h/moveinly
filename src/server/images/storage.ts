// The object storage plan images are kept in: Neon's, which speaks the S3 protocol (owner's
// decision of 2026-11-15). Requests are signed with `aws4fetch`; nothing else of S3 is used.
import { AwsClient } from 'aws4fetch'
import { env } from 'cloudflare:workers'

export const IMAGE_BUCKET = 'plan-images'
const TIMEOUT_MS = 20_000

export interface StoredFile {
  body: ReadableStream<Uint8Array> | null
  type: string
  /** The file's name as the browser sent it (URI-encoded). */
  name: string
  size: number
}

/** Files by key. Calls reject when the storage cannot be reached or refuses. */
export interface ImageStorage {
  put: (
    key: string,
    data: ArrayBuffer,
    type: string,
    name: string,
  ) => Promise<void>
  get: (key: string) => Promise<StoredFile | null>
  has: (key: string) => Promise<boolean>
  /** How many files have keys starting with `prefix` (counted up to a thousand). */
  count: (prefix: string) => Promise<number>
  /** Deletes every file whose key starts with `prefix`. Resolves to how many went. */
  removeAll: (prefix: string) => Promise<number>
}

const setting = (name: string): string | null => {
  const value = env[name]
  return typeof value === 'string' && value !== '' ? value : null
}

/** The storage of the app, or null while it is not configured (Worker secrets `STORAGE_*`). */
export function imageStorage(): ImageStorage | null {
  const endpoint = setting('STORAGE_ENDPOINT')
  const accessKeyId = setting('STORAGE_ACCESS_KEY_ID')
  const secretAccessKey = setting('STORAGE_SECRET_ACCESS_KEY')
  if (!endpoint || !accessKeyId || !secretAccessKey) return null
  return createImageStorage({
    endpoint,
    accessKeyId,
    secretAccessKey,
    region: setting('STORAGE_REGION') ?? 'auto',
  })
}

export function createImageStorage(options: {
  endpoint: string
  accessKeyId: string
  secretAccessKey: string
  region: string
}): ImageStorage {
  const client = new AwsClient({
    accessKeyId: options.accessKeyId,
    secretAccessKey: options.secretAccessKey,
    region: options.region,
    service: 's3',
    // No waiting and trying again here: a Worker's time is short, and the browser tries again itself.
    retries: 0,
  })
  const bucket = `${options.endpoint.replace(/\/$/, '')}/${IMAGE_BUCKET}`
  // A key is "<owner>/<image>". Each part is escaped here, whatever is in it, so that the key
  // the storage keeps is exactly the key that was asked for (and that a list finds it by).
  const address = (key: string) =>
    `${bucket}/${key.split('/').map(encodeURIComponent).join('/')}`
  const send = (url: string, init: RequestInit = {}) =>
    client.fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
  const failed = (what: string, response: Response) =>
    new Error(`Image storage: ${what} answered ${response.status}`)

  const keysUnder = async (prefix: string): Promise<string[]> => {
    const response = await send(
      `${bucket}?list-type=2&prefix=${encodeURIComponent(prefix)}`,
    )
    if (!response.ok) throw failed('list', response)
    const text = await response.text()
    return [...text.matchAll(/<Key>([^<]*)<\/Key>/g)].map((match) =>
      decodeXml(match[1]),
    )
  }

  return {
    put: async (key, data, type, name) => {
      const response = await send(address(key), {
        method: 'PUT',
        body: data,
        headers: { 'content-type': type, 'x-amz-meta-name': name },
      })
      if (!response.ok) throw failed('put', response)
    },
    get: async (key) => {
      const response = await send(address(key))
      if (response.status === 404) return null
      if (!response.ok) throw failed('get', response)
      return {
        body: response.body,
        type: response.headers.get('content-type') ?? '',
        name: response.headers.get('x-amz-meta-name') ?? '',
        size: Number(response.headers.get('content-length') ?? 0),
      }
    },
    has: async (key) => {
      const response = await send(address(key), { method: 'HEAD' })
      if (response.status === 404) return false
      if (!response.ok) throw failed('head', response)
      return true
    },
    count: async (prefix) => (await keysUnder(prefix)).length,
    removeAll: async (prefix) => {
      let removed = 0
      // A list gives up to a thousand keys: ask again until none are left.
      for (let round = 0; round < 20; round++) {
        const keys = await keysUnder(prefix)
        if (keys.length === 0) break
        for (const key of keys) {
          const response = await send(address(key), { method: 'DELETE' })
          if (!response.ok && response.status !== 404)
            throw failed('delete', response)
          removed += 1
        }
      }
      return removed
    },
  }
}

function decodeXml(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}
