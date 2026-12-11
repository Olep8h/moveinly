import { describe, expect, it } from 'vitest'
import {
  CONTAINER_ENV_KEYS,
  alertSettingsOf,
  containerEnv,
  exitCodeOf,
  routeOf,
  stalenessNote,
} from './control'

const TOKEN = 'a'.repeat(64)
const post = (path: string, token?: string, method = 'POST') =>
  new Request(`https://moveinly-backup.example.workers.dev${path}`, {
    method,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })

describe('the container’s environment', () => {
  it('passes the job’s settings and nothing else', () => {
    const env = Object.fromEntries(
      CONTAINER_ENV_KEYS.map((key) => [key, ` ${key}-value `]),
    )
    const { env: given, missing } = containerEnv({
      ...env,
      BACKUP_TRIGGER_TOKEN: TOKEN,
      BACKUP_RUN: {},
    })
    expect(missing).toEqual([])
    expect(Object.keys(given).sort()).toEqual([...CONTAINER_ENV_KEYS].sort())
    expect(given.BACKUP_DATABASE_URL).toBe('BACKUP_DATABASE_URL-value')
  })

  it('names what is missing', () => {
    const { missing } = containerEnv({
      BACKUP_DATABASE_URL: 'x',
      RESEND_API_KEY: '',
    })
    expect(missing).toContain('RESEND_API_KEY')
    expect(missing).not.toContain('BACKUP_DATABASE_URL')
  })

  it('knows when the owner can be mailed', () => {
    const mail = {
      RESEND_API_KEY: 'k',
      BACKUP_ALERT_TO: 'o@example.com',
      MAIL_FROM: 'm',
    }
    expect(alertSettingsOf(mail)).toEqual({
      apiKey: 'k',
      to: 'o@example.com',
      from: 'm',
    })
    expect(alertSettingsOf({ ...mail, BACKUP_ALERT_TO: undefined })).toBeNull()
  })
})

describe('a run by hand', () => {
  it('needs POST, the path and the token', async () => {
    expect(await routeOf(post('/run', TOKEN), TOKEN)).toBe('run')
    expect(await routeOf(post('/alert-test', TOKEN), TOKEN)).toBe('alert-test')
    expect(await routeOf(post('/run', 'b'.repeat(64)), TOKEN)).toBe('not-found')
    expect(await routeOf(post('/run'), TOKEN)).toBe('not-found')
    expect(await routeOf(post('/run', TOKEN, 'GET'), TOKEN)).toBe('not-found')
    expect(await routeOf(post('/', TOKEN), TOKEN)).toBe('not-found')
  })

  it('is closed while the token is missing or short', async () => {
    expect(await routeOf(post('/run', ''), undefined)).toBe('not-found')
    expect(await routeOf(post('/run', 'short'), 'short')).toBe('not-found')
  })
})

describe('the container’s end', () => {
  it('reads the exit code monitor() rejects with', () => {
    expect(
      exitCodeOf(Object.assign(new Error('exited'), { exitCode: 2 })),
    ).toBe(2)
    expect(exitCodeOf(new Error('gone'))).toBeNull()
    expect(exitCodeOf({ exitCode: '1' })).toBeNull()
  })
})

describe('last week’s backup', () => {
  const week = (folder: string) =>
    ['db.dump.age', 'images.tar.age', 'manifest.json.age'].map(
      (f) => `${folder}/${f}`,
    )

  it('says nothing before the first backup or when last week’s is there', () => {
    const now = new Date('2026-12-20T05:17:00Z')
    expect(stalenessNote([], now)).toBeNull()
    expect(stalenessNote(week('2026-12-13T0517Z'), now)).toBeNull()
  })

  it('speaks up when the newest whole backup is older than 8 days', () => {
    const now = new Date('2026-12-27T05:17:00Z')
    const keys = [...week('2026-12-13T0517Z'), '2026-12-20T0517Z/db.dump.age']
    expect(stalenessNote(keys, now)).toContain('2026-12-13T0517Z, 14 days old')
  })
})
