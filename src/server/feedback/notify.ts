// The mail to the owner for each stored message (`sendOwnerMail`). It holds what the privacy text
// names: the topic, the country and the first lines, with the page and the language; never the
// reply address, the shops, the account or the screenshot.
import { sendOwnerMail } from '#/server/mail/ownerMail'
import type { OwnerMail, OwnerMailOptions } from '#/server/mail/ownerMail'
import type { FeedbackRow } from './store'

/** How much of the message the mail carries; the rest is on the owner's page. */
export const MAIL_EXCERPT_LENGTH = 500

export interface NotifyOptions extends OwnerMailOptions {
  /** The app's origin, for the link to the owner's list. */
  origin: string
}

/** Tells the owner about a stored message. Rejects when Resend does not take it (the caller logs it). */
export function notifyOwner(
  row: FeedbackRow,
  options: NotifyOptions,
): Promise<void> {
  return sendOwnerMail(feedbackMail(row, options.origin), options)
}

/** The mail about one message. */
export function feedbackMail(row: FeedbackRow, origin: string): OwnerMail {
  return { subject: subjectOf(row), text: textOf(row, origin) }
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
