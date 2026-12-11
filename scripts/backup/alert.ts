// The mail that tells the owner a backup failed, through Resend like the app's other mails to the
// owner (src/server/mail/ownerMail.ts). It names the step that failed (our own fixed sentence),
// never data.
import { sendOwnerMail } from '../../src/server/mail/ownerMail'
import type { OwnerMail } from '../../src/server/mail/ownerMail'

export interface AlertSettings {
  /** `RESEND_API_KEY` */
  apiKey: string
  /** `BACKUP_ALERT_TO`, the owner's address */
  to: string
  /** `MAIL_FROM` */
  from: string
}

export function alertMail(reason: string, when: Date): OwnerMail {
  return {
    subject: 'moveinly: the weekly backup failed',
    text: [
      `The backup of ${when.toISOString().slice(0, 16).replace('T', ' ')} UTC failed:`,
      '',
      reason,
      '',
      'Logs: Cloudflare dashboard → Workers → moveinly-backup → Logs (kept 7 days).',
      'What to do: docs/backup.md, "When a backup fails".',
    ].join('\n'),
  }
}

export async function sendAlert(
  settings: AlertSettings,
  reason: string,
  when: Date,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  await sendOwnerMail(alertMail(reason, when), {
    apiKey: settings.apiKey,
    to: settings.to,
    from: settings.from,
    fetch: fetcher,
  })
}
