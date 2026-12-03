// One short mail to the owner for each stored message, through Resend's HTTP API (no SDK). It
// holds what the privacy text names: the topic, the country and the first lines, with the page
// and the language; never the reply address, the shops, the account or the screenshot. The
// caller runs it after the row is stored, and a failure never fails the form.
import type { FeedbackRow } from './store'

const RESEND_URL = 'https://api.resend.com/emails'
/** Without a domain of our own Resend sends from its onboarding address, to the account's own address only. */
const SENDER = 'moveinly <onboarding@resend.dev>'
/** How much of the message the mail carries; the rest is on the owner's page. */
export const MAIL_EXCERPT_LENGTH = 500
/** Resend answers in well under a second; a hanging call must not hold the Worker. */
const TIMEOUT_MS = 8000

export interface NotifyOptions {
  /** `RESEND_API_KEY`; null or blank: nothing is sent. */
  apiKey: string | null
  /** `FEEDBACK_NOTIFY_TO`, the owner's address; null or blank: nothing is sent. */
  to: string | null
  fetch: typeof fetch
  /** The app's origin, for the link to the owner's list. */
  origin: string
}

/** Tells the owner about a stored message. Rejects when Resend does not take it (the caller logs it). */
export async function notifyOwner(
  row: FeedbackRow,
  options: NotifyOptions,
): Promise<void> {
  const apiKey = options.apiKey?.trim() ?? ''
  const to = options.to?.trim() ?? ''
  if (apiKey === '' || to === '') return
  const response = await options.fetch(RESEND_URL, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: SENDER,
      to: [to],
      subject: subjectOf(row),
      text: textOf(row, options.origin),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  // Its body is not read: it may echo what was sent.
  if (!response.ok) throw new Error(`Resend answered ${response.status}`)
}

/** `Feedback: country (PL)`, or `Feedback: bug` for a topic without a country. */
function subjectOf(row: FeedbackRow): string {
  return row.country === null
    ? `Feedback: ${row.topic}`
    : `Feedback: ${row.topic} (${row.country})`
}

function textOf(row: FeedbackRow, origin: string): string {
  const excerpt = Array.from(row.message).slice(0, MAIL_EXCERPT_LENGTH)
  const isCut = Array.from(row.message).length > MAIL_EXCERPT_LENGTH
  return [
    `Topic: ${row.topic}`,
    ...(row.country === null ? [] : [`Country: ${row.country}`]),
    `Page: ${row.page}`,
    `Language: ${row.locale}`,
    '',
    excerpt.join('') + (isCut ? ' […]' : ''),
    '',
    `All messages: ${new URL('/admin/feedback', origin).href}`,
  ].join('\n')
}
