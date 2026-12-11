// One short mail to the owner through Resend's HTTP API (no SDK), from `MAIL_FROM` (the Worker's
// variable: `moveinly <noreply@moveinly.app>` since the domain was verified at Resend, 2026-12-10).
// The owner is the only one ever mailed. The message builders live beside what they tell about
// (`feedback/notify.ts`, `aiAccess/notify.ts`); the caller runs this after its row is stored, and
// a failure never fails the request.

const RESEND_URL = 'https://api.resend.com/emails'
/** Resend answers in well under a second; a hanging call must not hold the Worker. */
const TIMEOUT_MS = 8000

export interface OwnerMail {
  subject: string
  text: string
}

export interface OwnerMailOptions {
  /** `RESEND_API_KEY`; null or blank: nothing is sent. */
  apiKey: string | null
  /** `FEEDBACK_NOTIFY_TO`, the owner's address; null or blank: nothing is sent. */
  to: string | null
  /** The sender, `MAIL_FROM` (`siteSettings().mailFrom`). */
  from: string
  fetch: typeof fetch
}

/** Sends `mail` to the owner. Rejects when Resend does not take it (the caller logs it). */
export async function sendOwnerMail(
  mail: OwnerMail,
  options: OwnerMailOptions,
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
      from: options.from,
      to: [to],
      subject: mail.subject,
      text: mail.text,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  // Its body is not read: it may echo what was sent.
  if (!response.ok) throw new Error(`Resend answered ${response.status}`)
}

/** A Worker secret as the Worker has it: a string, or nothing. */
export const secretOf = (value: unknown): string | null =>
  typeof value === 'string' ? value : null
