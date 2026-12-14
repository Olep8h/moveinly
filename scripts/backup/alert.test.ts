import { describe, expect, it, vi } from 'vitest'
import { alertMail, sendAlert } from './alert'

const settings = {
  apiKey: 're_key',
  to: 'owner@example.com',
  from: 'moveinly <noreply@moveinly.app>',
}

describe('the failure mail', () => {
  it('says what failed and where to look', () => {
    const mail = alertMail(
      'pg_dump failed (exit 1)',
      new Date('2026-12-13T05:17:30Z'),
      'the log file',
    )
    expect(mail.subject).toBe('moveinly: the weekly backup failed')
    expect(mail.text).toContain('2026-12-13 05:17 UTC')
    expect(mail.text).toContain('pg_dump failed (exit 1)')
    expect(mail.text).toContain('Log: the log file.')
    expect(mail.text).toContain('docs/backup.md')
  })

  it('goes to the owner through Resend, and a refusal is an error', async () => {
    const fetcher = vi.fn(async () => new Response(null, { status: 200 }))
    await sendAlert(settings, 'x', new Date(), 'logs', fetcher)
    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe('https://api.resend.com/emails')
    expect(JSON.parse(String(init.body))).toMatchObject({
      to: ['owner@example.com'],
      from: settings.from,
    })
    const refusing = vi.fn(async () => new Response(null, { status: 401 }))
    await expect(
      sendAlert(settings, 'x', new Date(), 'logs', refusing),
    ).rejects.toThrow('401')
  })
})
