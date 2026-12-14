// The watch over the weekly backup (docs/backup.md): the backup runs on the owner's Mac, which can
// be off, broken or gone, so something else has to notice when there is none. Once a day this Worker
// lists the backup bucket and mails the owner when the newest whole backup is over 8 days old. It
// reads names only: the files are encrypted, and it never opens them.
import { sendOwnerMail } from '../../../src/server/mail/ownerMail'
import { concernOf, keysOf, watchMail } from './watch'
import type { BackupBucket } from './watch'

interface WatchEnv {
  BACKUPS: BackupBucket
  MAIL_FROM?: string
  /** Secrets. */
  RESEND_API_KEY?: string
  BACKUP_ALERT_TO?: string
}

export default {
  async scheduled(_controller: unknown, env: WatchEnv): Promise<void> {
    const { MAIL_FROM: from, RESEND_API_KEY: apiKey, BACKUP_ALERT_TO: to } = env
    // Checked on every run, so a watch that could not mail is seen before it has to.
    if (!from || !apiKey?.trim() || !to?.trim())
      throw new Error('RESEND_API_KEY, BACKUP_ALERT_TO or MAIL_FROM is not set')
    const concern = await keysOf(env.BACKUPS).then(
      (keys) => concernOf(keys, new Date()),
      () => 'The backup bucket could not be read.',
    )
    console.log(`watch: ${concern ?? 'a fresh backup is there'}`)
    if (concern)
      await sendOwnerMail(watchMail(concern), {
        apiKey,
        to,
        from,
        fetch: (...args) => fetch(...args),
      })
  },
}
