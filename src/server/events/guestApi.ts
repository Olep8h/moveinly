// `POST /api/events/guest`: the steps of one visit without an account, in one request as the visitor
// leaves (`navigator.sendBeacon`). Nothing in it names anyone, and nothing that could is kept: the
// address is only the limiter's key, the browser's name only tells a bot and a phone.
import { z } from 'zod'
import { readUpTo } from '#/server/images/api'
import { GUEST_LOCALES, GUEST_STEP_KEYS } from './guestSteps'
import type { RateLimiter } from '#/server/products/guard'
import type { GuestCounter } from './guestCounts'

/** Every step there is, with its detail, is under 1 KB. */
export const MAX_GUEST_BODY_BYTES = 2048

export interface GuestEventsContext {
  /** The counter behind `GUEST_COUNTS`; null where there is none. */
  counter: GuestCounter | null
  /** `GUEST_EVENTS_LIMITER`, or null where there is none. */
  limiter: RateLimiter | null
  now?: () => Date
}

const bodySchema = z.strictObject({
  locale: z.enum(GUEST_LOCALES),
  steps: z
    .array(z.string().refine((step) => GUEST_STEP_KEYS.has(step)))
    .min(1)
    .max(GUEST_STEP_KEYS.size),
})

const refuse = (status: number, name: string) =>
  Response.json(
    { status: name },
    { status, headers: { 'cache-control': 'no-store' } },
  )
/** Nobody reads the answer to a beacon. */
const done = () =>
  new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })

const BOT =
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor|curl|wget|python|axios|node/i

/** Programs that say what they are; no browser string at all is one too. */
export const isBot = (userAgent: string | null): boolean =>
  userAgent === null || userAgent.trim() === '' || BOT.test(userAgent)

/** Our own checks against a live site say so (`CHECK_HEADER`, or `CHECK_MARK` in the browser name). */
export const CHECK_HEADER = 'x-moveinly-check'
export const CHECK_MARK = 'moveinly-check'

/** One of our automatic checks (curl, Playwright), never a visitor. */
export const isOurCheck = (headers: Headers): boolean =>
  headers.get(CHECK_HEADER) === '1' ||
  (headers.get('user-agent') ?? '').includes(CHECK_MARK)

/** A phone, by what the browser sends with every request: its hint, else its name. */
export function isPhone(headers: Headers): boolean {
  const hint = headers.get('sec-ch-ua-mobile')
  if (hint !== null) return hint.trim() === '?1'
  return /iPhone|iPod|Mobi/i.test(headers.get('user-agent') ?? '')
}

export async function answerGuestEvents(
  request: Request,
  context: GuestEventsContext,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'invalid')
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return refuse(403, 'forbidden')
  const { counter } = context
  if (counter === null) return refuse(503, 'unavailable')
  // Let go without a word, and not counted.
  if (isBot(request.headers.get('user-agent')) || isOurCheck(request.headers))
    return done()
  if (!(await mayGoOn(context.limiter, request)))
    return refuse(429, 'slow-down')
  const data = await readUpTo(request, MAX_GUEST_BODY_BYTES)
  if (data === null) return refuse(413, 'too-large')
  let json: unknown
  try {
    json = JSON.parse(new TextDecoder().decode(data))
  } catch {
    return refuse(400, 'invalid')
  }
  const body = bodySchema.safeParse(json)
  if (!body.success) return refuse(400, 'invalid')
  try {
    await counter.add({
      day: (context.now ?? (() => new Date()))().toISOString().slice(0, 10),
      ...body.data,
      phone: isPhone(request.headers),
    })
  } catch {
    return refuse(503, 'unavailable')
  }
  return done()
}

/** The limiter's word, by address. A limiter that is down lets the visit through. */
async function mayGoOn(
  limiter: RateLimiter | null,
  request: Request,
): Promise<boolean> {
  if (limiter === null) return true
  try {
    const key = request.headers.get('cf-connecting-ip') ?? 'unknown'
    return (await limiter.limit({ key })).success
  } catch {
    return true
  }
}
