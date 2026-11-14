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
  /** The files whose keys start with `prefix` (up to a thousand), with when each was written. */
  list: (prefix: string) => Promise<Array<{ key: string; modifiedAt: number }>>
  /** Deletes these files, in one request. Keys that are not there are no error. */
  remove: (keys: string[]) => Promise<void>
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

  const list: ImageStorage['list'] = async (prefix) => {
    const response = await send(
      `${bucket}?list-type=2&prefix=${encodeURIComponent(prefix)}`,
    )
    if (!response.ok) throw failed('list', response)
    const text = await response.text()
    return [...text.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].flatMap(
      ([, entry]) => {
        const key = /<Key>([^<]*)<\/Key>/.exec(entry)?.[1]
        if (key === undefined) return []
        const modified = /<LastModified>([^<]*)<\/LastModified>/.exec(entry)
        const modifiedAt = modified ? Date.parse(modified[1]) : NaN
        return [
          {
            key: decodeXml(key),
            // A file without a readable date counts as just written.
            modifiedAt: Number.isNaN(modifiedAt) ? Date.now() : modifiedAt,
          },
        ]
      },
    )
  }

  const remove: ImageStorage['remove'] = async (keys) => {
    if (keys.length === 0) return
    // One request for all of them: a Worker may make only so many requests per visit.
    const response = await send(`${bucket}?delete`, {
      method: 'POST',
      headers: { 'content-type': 'application/xml' },
      body: `<?xml version="1.0" encoding="UTF-8"?><Delete><Quiet>true</Quiet>${keys
        .map((key) => `<Object><Key>${encodeXml(key)}</Key></Object>`)
        .join('')}</Delete>`,
    })
    if (!response.ok) throw failed('delete', response)
    if ((await response.text()).includes('<Error>'))
      throw new Error('Image storage: some files were not deleted')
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
    list,
    remove,
    removeAll: async (prefix) => {
      let removed = 0
      // A list gives up to a thousand keys: ask again until none are left.
      for (let round = 0; round < 10; round++) {
        const keys = (await list(prefix)).map((file) => file.key)
        if (keys.length === 0) break
        await remove(keys)
        removed += keys.length
      }
      return removed
    },
  }
}

function encodeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function decodeXml(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}
