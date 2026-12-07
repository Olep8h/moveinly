// The mail to the owner when an account asks for "Plan from a picture (beta)" (S1): the address,
// the note and the way to the owner's page, nothing else. Only a new request is told; the
// person who asked is never mailed (Resend mails only the owner until we have our own domain).
import { sendOwnerMail } from '#/server/mail/ownerMail'
import type { OwnerMail, OwnerMailOptions } from '#/server/mail/ownerMail'
import type { AiAccessRow } from './store'

export interface AiRequestNotifyOptions extends OwnerMailOptions {
  /** The app's origin, for the link to the owner's list. */
  origin: string
}

export function notifyAiRequest(
  access: AiAccessRow,
  options: AiRequestNotifyOptions,
): Promise<void> {
  return sendOwnerMail(aiRequestMail(access, options.origin), options)
}

/** The mail about one request. */
export function aiRequestMail(access: AiAccessRow, origin: string): OwnerMail {
  return {
    subject: `Plan from a picture: access asked by ${access.email}`,
    text: [
      `Address: ${access.email}`,
      `Note: ${access.note ?? '(none)'}`,
      '',
      `Approve or reject: ${new URL('/admin/ai-requests', origin).href}`,
    ].join('\n'),
  }
}
