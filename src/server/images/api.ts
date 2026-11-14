// Plan images of signed-in users: what the browser may ask, and the checks every request goes
// through. The files live in object storage (`storage.ts`), under the id of their owner; an
// image is written once and never changed (a replaced plan image is a new image with a new id).
import type { ImageStorage } from './storage'

/** The same kinds and size the editor accepts (a test keeps the two in step). */
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024
/** A project has one plan image, an account at most 50 projects; the rest is room for images not yet swept. */
export const MAX_IMAGES_PER_OWNER = 60
const MAX_NAME_LENGTH = 600

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Where the images of one account are kept. */
export const imagePrefix = (ownerId: string) =>
  `${encodeURIComponent(ownerId)}/`
export const imageKey = (ownerId: string, imageId: string) =>
  `${imagePrefix(ownerId)}${imageId.toLowerCase()}`

const answer = (status: number, name: string) =>
  Response.json(
    { status: name },
    { status, headers: { 'cache-control': 'no-store' } },
  )

/** What the file really is, by its first bytes: the stated type alone is just a claim. */
function sniff(bytes: Uint8Array): (typeof IMAGE_TYPES)[number] | null {
  const starts = (...signature: number[]) =>
    signature.every((byte, index) => bytes[index] === byte)
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (starts(0xff, 0xd8, 0xff)) return 'image/jpeg'
  // "RIFF" .... "WEBP"
  if (
    starts(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  )
    return 'image/webp'
  return null
}

/**
 * Answers one request about a plan image. `userId` is who the session says is asking (null:
 * nobody), `storage` null when the server has none configured. The browser names the account
 * it is working for in `x-owner-id`; when someone else is signed in, nothing is done.
 */
export async function answerImageRequest(
  request: Request,
  imageId: string,
  context: { userId: string | null; storage: ImageStorage | null },
): Promise<Response> {
  const { userId, storage } = context
  if (userId === null || userId === '') return answer(401, 'signed-out')
  if (request.headers.get('x-owner-id') !== userId)
    return answer(409, 'other-user')
  if (storage === null) return answer(503, 'unavailable')
  if (!UUID.test(imageId)) return answer(400, 'invalid')
  const key = imageKey(userId, imageId)
  try {
    if (request.method === 'GET') return await read(storage, key)
    if (request.method === 'PUT')
      return await write(request, storage, userId, key)
    return answer(405, 'invalid')
  } catch {
    // A failing storage is "not now"; its message (addresses, keys) stays here.
    return answer(503, 'unavailable')
  }
}

async function read(storage: ImageStorage, key: string): Promise<Response> {
  const file = await storage.get(key)
  if (!file) return answer(404, 'not-found')
  // Only a kind this server would have stored is served as that kind.
  const type = IMAGE_TYPES.find((known) => known === file.type)
  if (!type) return answer(404, 'not-found')
  return new Response(file.body, {
    headers: {
      'content-type': type,
      'content-length': String(file.size),
      'x-image-name': file.name,
      // The image of an id never changes; it is the owner's alone.
      'cache-control': 'private, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
      'content-disposition': 'attachment',
    },
  })
}

async function write(
  request: Request,
  storage: ImageStorage,
  userId: string,
  key: string,
): Promise<Response> {
  // Only the app's own pages write: a session cookie alone is not enough.
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return answer(403, 'forbidden')
  const type = IMAGE_TYPES.find(
    (known) => known === request.headers.get('content-type'),
  )
  if (!type) return answer(415, 'unsupported')
  if (Number(request.headers.get('content-length') ?? 0) > MAX_IMAGE_BYTES)
    return answer(413, 'too-large')
  const data = await request.arrayBuffer()
  if (data.byteLength === 0 || data.byteLength > MAX_IMAGE_BYTES)
    return answer(413, 'too-large')
  if (sniff(new Uint8Array(data, 0, Math.min(12, data.byteLength))) !== type)
    return answer(415, 'unsupported')

  if (await storage.has(key)) return answer(200, 'ok')
  if ((await storage.count(imagePrefix(userId))) >= MAX_IMAGES_PER_OWNER)
    return answer(409, 'limit')
  const name = (request.headers.get('x-image-name') ?? '').slice(
    0,
    MAX_NAME_LENGTH,
  )
  await storage.put(key, data, type, /^[\w.%~!*'()-]*$/.test(name) ? name : '')
  return answer(201, 'ok')
}
