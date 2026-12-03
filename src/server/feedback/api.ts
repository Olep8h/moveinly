// The feedback form over HTTP (`POST /api/feedback`): a message from an account, or from a guest
// who passed Turnstile, with an optional screenshot. The body is `multipart/form-data`: `data`
// (JSON, `feedbackSchema`) and the file `screenshot`. The screenshot is stored without its
// metadata under `feedback/<message id>`; the owner is told after the row is stored, and a
// failure to tell never fails the form. `GET /api/feedback/context` gives the form the
// visitor's country, to preselect it.
import { readUpTo, sniffImageType } from '#/server/images/api'
import { countryOf } from '#/server/catalogue/settings'
import { feedbackSchemaFor, MAX_SCREENSHOT_BYTES } from './schema'
import { saveFeedback } from './store'
import { stripMetadata } from './stripMetadata'
import type { ImageStorage } from '#/server/images/storage'
import type { RateLimiter } from '#/server/products/guard'
import type { ProjectsDb } from '#/server/projects/store'
import type { FeedbackData } from './schema'
import type { FeedbackRow } from './store'

/** A screenshot, the message and the multipart's own lines. */
export const MAX_FEEDBACK_BODY_BYTES = MAX_SCREENSHOT_BYTES + 64 * 1024

/** Where a message's screenshot is kept in the object storage. */
export const screenshotKey = (feedbackId: string) => `feedback/${feedbackId}`

export interface FeedbackContext {
  /** Who the session says is asking; null: a guest. */
  userId: string | null
  db: ProjectsDb | null
  storage: ImageStorage | null
  /** `FEEDBACK_LIMITER`, or null where there is none (tests, local development). */
  limiter: RateLimiter | null
  /** Turnstile for a guest (`checkTurnstile`). */
  checkPerson: (request: Request) => Promise<boolean>
  /** Tells the owner about a stored message; may reject. */
  notify: (row: FeedbackRow) => Promise<void>
  /** Keeps the Worker alive for work after the answer (the Worker's `ctx.waitUntil`). */
  waitUntil: (promise: Promise<unknown>) => void
  now?: () => Date
}

const answer = (status: number, name: string) =>
  Response.json(
    { status: name },
    { status, headers: { 'cache-control': 'no-store' } },
  )

/** A screenshot as it will be stored. */
interface Screenshot {
  data: Uint8Array
  type: 'image/png' | 'image/jpeg' | 'image/webp'
}

export async function answerFeedbackRequest(
  request: Request,
  context: FeedbackContext,
): Promise<Response> {
  if (request.method !== 'POST') return answer(405, 'invalid')
  // Only the app's own pages send: a session cookie alone is not enough.
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return answer(403, 'forbidden')
  const { userId } = context
  const isGuest = userId === null || userId === ''
  if (!(await mayGoOn(request, context.limiter, isGuest ? null : userId)))
    return answer(429, 'slow-down')
  if (context.db === null) return answer(503, 'unavailable')

  if (
    Number(request.headers.get('content-length') ?? 0) > MAX_FEEDBACK_BODY_BYTES
  )
    return answer(413, 'too-large')
  const body = await readUpTo(request, MAX_FEEDBACK_BODY_BYTES)
  if (body === null) return answer(413, 'too-large')
  let form: FormData
  try {
    form = await new Response(body, {
      headers: { 'content-type': request.headers.get('content-type') ?? '' },
    }).formData()
  } catch {
    return answer(400, 'invalid')
  }

  const data = parseData(form.get('data'), isGuest)
  if (data === null) return answer(400, 'invalid')
  const screenshot = await readScreenshot(form.get('screenshot'))
  if (screenshot === 'too-large') return answer(413, 'too-large')
  if (screenshot === 'invalid') return answer(400, 'invalid')
  if (screenshot !== null && context.storage === null)
    return answer(503, 'unavailable')

  // Last of the checks: a token is good for one request, so it is spent only on a message that
  // would otherwise be stored.
  if (isGuest && !(await context.checkPerson(request)))
    return answer(403, 'not-a-person')

  const now = (context.now ?? (() => new Date()))()
  const id = crypto.randomUUID()
  const row: FeedbackRow = {
    id,
    ownerId: isGuest ? null : userId,
    createdAt: now,
    topic: data.topic,
    country: data.country ?? null,
    shops: data.shops ?? null,
    message: data.message,
    replyEmail: data.replyEmail ?? null,
    page: data.page,
    locale: data.locale,
    viewportW: data.width,
    viewportH: data.height,
    dpr: data.dpr,
    build: data.build,
    screenshotKey: screenshot === null ? null : screenshotKey(id),
    screenshotAt: screenshot === null ? null : now,
    doneAt: null,
  }
  const stored = await store(row, screenshot, context.db, context.storage)
  if (!stored) return answer(503, 'unavailable')

  context.waitUntil(
    Promise.resolve()
      .then(() => context.notify(row))
      .catch((error: unknown) => {
        // The message is stored; the owner sees it in the list even without the mail.
        console.error(
          'feedback: telling the owner failed',
          error instanceof Error ? error.message : error,
        )
      }),
  )
  return answer(201, 'ok')
}

/** The limiter's word: an account by its id, a guest by the address it comes from. A limiter that is down lets the request through. */
async function mayGoOn(
  request: Request,
  limiter: RateLimiter | null,
  userId: string | null,
): Promise<boolean> {
  if (limiter === null) return true
  const key = userId ?? request.headers.get('cf-connecting-ip') ?? 'unknown'
  try {
    return (await limiter.limit({ key })).success
  } catch {
    return true
  }
}

function parseData(field: unknown, isGuest: boolean): FeedbackData | null {
  if (typeof field !== 'string') return null
  let json: unknown
  try {
    json = JSON.parse(field)
  } catch {
    return null
  }
  const parsed = feedbackSchemaFor(isGuest ? 'guest' : 'account').safeParse(
    json,
  )
  return parsed.success ? parsed.data : null
}

/** The screenshot, checked by its first bytes and stripped of its metadata; null when none was sent. */
async function readScreenshot(
  field: unknown,
): Promise<Screenshot | null | 'too-large' | 'invalid'> {
  if (field === null) return null
  if (!(field instanceof Blob)) return 'invalid'
  // An empty file input still sends a part.
  if (field.size === 0) return null
  if (field.size > MAX_SCREENSHOT_BYTES) return 'too-large'
  const bytes = new Uint8Array(await field.arrayBuffer())
  // What the file is decides, not what it is called.
  const type = sniffImageType(bytes.subarray(0, 12))
  if (type === null) return 'invalid'
  const data = stripMetadata(bytes, type)
  return data === null ? 'invalid' : { data, type }
}

/**
 * The screenshot first, then the row that points at it; when the row cannot be written the file
 * goes again, so a failure leaves nothing behind. False when either could not be stored.
 */
async function store(
  row: FeedbackRow,
  screenshot: Screenshot | null,
  db: ProjectsDb,
  storage: ImageStorage | null,
): Promise<boolean> {
  const key = row.screenshotKey
  try {
    if (screenshot !== null && storage !== null && key !== null)
      await storage.put(key, bufferOf(screenshot.data), screenshot.type, '')
  } catch {
    // A failing storage is "not now"; its message (addresses, keys) stays here.
    return false
  }
  try {
    await saveFeedback(db, row)
    return true
  } catch {
    if (key !== null && storage !== null)
      await storage.remove([key]).catch(() => undefined)
    return false
  }
}

/** The bytes as an ArrayBuffer of their own, copied only when they are a part of a larger one. */
function bufferOf(bytes: Uint8Array): ArrayBuffer {
  const { buffer } = bytes
  return buffer instanceof ArrayBuffer &&
    bytes.byteOffset === 0 &&
    bytes.byteLength === buffer.byteLength
    ? buffer
    : new Uint8Array(bytes).buffer
}

/** Two capital letters, and not Cloudflare's "unknown" (XX) or "Tor" (T1). */
const COUNTRY = /^[A-Z]{2}$/

/** The visitor's country for the form to preselect: Cloudflare's, or null. */
export function answerFeedbackContext(request: Request): Response {
  const raw = countryOf(request)
  const country =
    typeof raw === 'string' && COUNTRY.test(raw) && raw !== 'XX' ? raw : null
  return Response.json(
    { country },
    // Each visitor's own answer: no shared cache may keep it.
    { headers: { 'cache-control': 'private, no-store' } },
  )
}
