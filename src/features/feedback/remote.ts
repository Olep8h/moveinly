// The feedback form over the app's own server: `POST /api/feedback` (multipart: the fields as
// `data`, the picture as `screenshot`) and `GET /api/feedback/context` (the visitor's country).
import { z } from 'zod'
import type { FeedbackData } from '#/server/feedback/schema'

/** What became of a message: sent, or why not. */
export type SendResult =
  | 'ok'
  /** A guest's Turnstile proof was missing or refused: the widget gives a new one. */
  | 'not-a-person'
  | 'too-large'
  | 'slow-down'
  | 'invalid'
  | 'unavailable'

const STATUSES: ReadonlySet<string> = new Set([
  'ok',
  'not-a-person',
  'too-large',
  'slow-down',
  'invalid',
])

export async function sendFeedback(message: {
  data: FeedbackData
  screenshot: File | null
  /** A guest's Turnstile proof; null for an account (or when the check could not run). */
  token: string | null
}): Promise<SendResult> {
  const body = new FormData()
  body.set('data', JSON.stringify(message.data))
  if (message.screenshot !== null)
    body.set('screenshot', message.screenshot, message.screenshot.name)
  let response: Response
  try {
    response = await fetch('/api/feedback', {
      method: 'POST',
      credentials: 'same-origin',
      headers:
        message.token === null ? {} : { 'x-turnstile-token': message.token },
      body,
    })
  } catch {
    return 'unavailable'
  }
  const status = await statusOf(response)
  if (response.ok) return status === 'ok' ? 'ok' : 'unavailable'
  // Another origin ("forbidden") cannot be put right by the person: it is "not now" for them.
  return status !== null && status !== 'ok' && STATUSES.has(status)
    ? (status as SendResult)
    : 'unavailable'
}

async function statusOf(response: Response): Promise<string | null> {
  try {
    const json = (await response.json()) as { status?: unknown } | null
    return typeof json?.status === 'string' ? json.status : null
  } catch {
    return null
  }
}

const contextAnswer = z.object({
  country: z.string().length(2).nullable(),
})

/** The visitor's country as Cloudflare sees it, to preselect; null when it cannot be had. */
export async function fetchFeedbackContext(): Promise<{
  country: string | null
}> {
  try {
    const response = await fetch('/api/feedback/context', {
      credentials: 'same-origin',
    })
    if (!response.ok) return { country: null }
    const parsed = contextAnswer.safeParse(await response.json())
    return { country: parsed.success ? parsed.data.country : null }
  } catch {
    return { country: null }
  }
}
