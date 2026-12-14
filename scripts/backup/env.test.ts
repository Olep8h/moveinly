import { describe, expect, it } from 'vitest'
import { alertSettings, checkSettings, jobSettings } from './env'

const ACCOUNT = '0123456789abcdef0123456789abcdef'
const RECIPIENT = `age1pq1${'q'.repeat(1952)}`

const job = {
  BACKUP_DATABASE_URL:
    'postgresql://backup_reader:pw@ep-x.eu-central-1.aws.neon.tech/neondb?sslmode=require',
  BACKUP_STORAGE_ENDPOINT: 'https://br-x.storage.eu-central-1.aws.neon.tech',
  BACKUP_STORAGE_REGION: 'eu-central-1',
  BACKUP_STORAGE_ACCESS_KEY_ID: 'a',
  BACKUP_STORAGE_SECRET_ACCESS_KEY: 'b',
  BACKUP_R2_ENDPOINT: `https://${ACCOUNT}.eu.r2.cloudflarestorage.com`,
  BACKUP_R2_BUCKET: 'moveinly-backups',
  BACKUP_R2_ACCESS_KEY_ID: 'c',
  BACKUP_R2_SECRET_ACCESS_KEY: 'd',
  BACKUP_AGE_RECIPIENT: `${RECIPIENT}\n`,
  RESEND_API_KEY: 're_x',
  BACKUP_ALERT_TO: 'owner@example.com',
  MAIL_FROM: 'moveinly <noreply@moveinly.app>',
}

describe('job settings', () => {
  it('reads a whole set', () => {
    const parsed = jobSettings(job)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.settings.recipient).toBe(RECIPIENT)
    expect(parsed.settings.images.bucket).toBe('plan-images')
    expect(parsed.settings.images.region).toBe('eu-central-1')
    expect(parsed.settings.backups.region).toBe('auto')
    expect(parsed.settings.alert.to).toBe('owner@example.com')
  })

  it('can mail a failure even when other settings are missing', () => {
    expect(
      alertSettings({ ...job, BACKUP_DATABASE_URL: undefined })?.apiKey,
    ).toBe('re_x')
    expect(alertSettings({ ...job, BACKUP_ALERT_TO: '' })).toBeNull()
  })

  it('names what is missing, never a value', () => {
    const parsed = jobSettings({
      ...job,
      BACKUP_R2_SECRET_ACCESS_KEY: ' ',
      BACKUP_DATABASE_URL: undefined,
    })
    expect(parsed).toEqual({
      ok: false,
      problems: [
        'BACKUP_DATABASE_URL is not set',
        'BACKUP_R2_SECRET_ACCESS_KEY is not set',
      ],
    })
  })

  it('refuses the pooler, a bucket outside the EU and a classic age key', () => {
    const parsed = jobSettings({
      ...job,
      BACKUP_DATABASE_URL:
        'postgresql://u:p@ep-x-pooler.eu-central-1.aws.neon.tech/db',
      BACKUP_R2_ENDPOINT: `https://${ACCOUNT}.r2.cloudflarestorage.com`,
      BACKUP_AGE_RECIPIENT:
        'age1ql3z7hjy54pw3hyww5ayyfg7zqgvc7w3j2elw8zmrj2kg5sfn9aqmcac8p',
    })
    expect(parsed.ok).toBe(false)
    if (parsed.ok) return
    expect(parsed.problems).toHaveLength(3)
    expect(parsed.problems.join(' ')).not.toContain('u:p@')
  })

  it('takes a stand-in endpoint only in a rehearsal', () => {
    const local = { ...job, BACKUP_R2_ENDPOINT: 'http://127.0.0.1:9000' }
    expect(jobSettings(local).ok).toBe(false)
    expect(jobSettings({ ...local, BACKUP_REHEARSAL: 'on' }).ok).toBe(true)
  })
})

describe('restore check settings', () => {
  it('uses the job’s token when there is no read-only one', () => {
    const parsed = checkSettings(job)
    expect(parsed.ok && parsed.settings.backups.accessKeyId).toBe(
      job.BACKUP_R2_ACCESS_KEY_ID,
    )
  })

  it('uses the read-only token when there is one', () => {
    const parsed = checkSettings({
      BACKUP_R2_ENDPOINT: job.BACKUP_R2_ENDPOINT,
      BACKUP_R2_BUCKET: 'moveinly-backups',
      BACKUP_R2_READ_ACCESS_KEY_ID: 'r',
      BACKUP_R2_READ_SECRET_ACCESS_KEY: 's',
      BACKUP_R2_ACCESS_KEY_ID: 'the job’s',
    })
    expect(parsed.ok && parsed.settings.backups.accessKeyId).toBe('r')
    expect(checkSettings({}).ok).toBe(false)
  })
})
