import { describe, expect, it, vi } from 'vitest'
import worker from './index'
import { concernOf, keysOf, watchMail } from './watch'

const whole = (folder: string) =>
  ['db.dump.age', 'images.tar.age', 'manifest.json.age'].map(
    (file) => `${folder}/${file}`,
  )
const pages = (...listed: string[][]) => ({
  list: vi.fn(async ({ cursor }: { cursor?: string }) => {
    const index = cursor ? Number(cursor) : 0
    const truncated = index < listed.length - 1
    return {
      objects: listed[index].map((key) => ({ key })),
      truncated,
      ...(truncated ? { cursor: String(index + 1) } : {}),
    }
  }),
})
const NOW = new Date('2026-12-21T09:41:00Z')

describe('the watch over the backups', () => {
  it('is quiet while the newest whole backup is fresh', () => {
    expect(concernOf(whole('2026-12-20T0801Z'), NOW)).toBeNull()
    expect(concernOf(whole('2026-12-13T0942Z'), NOW)).toBeNull()
  })

  it('speaks up past eight days, about a half-done backup too, and when there is none', () => {
    expect(concernOf(whole('2026-12-13T0801Z'), NOW)).toContain(
      '2026-12-13T0801Z, 8 days old',
    )
    expect(
      concernOf(
        [...whole('2026-12-06T0801Z'), '2026-12-20T0801Z/db.dump.age'],
        NOW,
      ),
    ).toContain('2026-12-06T0801Z')
    expect(concernOf([], NOW)).toContain('no whole backup')
  })

  it('reads every page of the listing', async () => {
    const bucket = pages(['a', 'b'], ['c'])
    expect(await keysOf(bucket)).toEqual(['a', 'b', 'c'])
    expect(bucket.list).toHaveBeenCalledTimes(2)
  })

  it('says what to do', () => {
    expect(watchMail('Old.').text).toMatch(/^Old\.[\s\S]*pnpm backup:now/)
  })
})

describe('its daily run', () => {
  const env = {
    MAIL_FROM: 'moveinly <noreply@moveinly.app>',
    RESEND_API_KEY: 're_key',
    BACKUP_ALERT_TO: 'owner@example.com',
  }
  const mail = (status = 200) => {
    const fetcher = vi.fn<typeof fetch>(
      async () => new Response(null, { status }),
    )
    vi.stubGlobal('fetch', fetcher)
    return fetcher
  }
  const fresh = () => {
    const time = new Date(Date.now() - 86_400_000).toISOString()
    return whole(`${time.slice(0, 13)}${time.slice(14, 16)}Z`)
  }

  it('mails nothing while all is well', async () => {
    const fetcher = mail()
    await worker.scheduled(null, { ...env, BACKUPS: pages(fresh()) })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('mails the owner when there is no backup, and when the bucket cannot be read', async () => {
    const fetcher = mail()
    await worker.scheduled(null, { ...env, BACKUPS: pages([]) })
    expect(String(fetcher.mock.calls[0][1]?.body)).toContain('no whole backup')
    const broken = { list: () => Promise.reject(new Error('secret detail')) }
    await worker.scheduled(null, { ...env, BACKUPS: broken })
    const body = String(fetcher.mock.calls[1][1]?.body)
    expect(body).toContain('could not be read')
    expect(body).not.toContain('secret detail')
  })

  it('fails out loud when the mail cannot go', async () => {
    mail(401)
    await expect(
      worker.scheduled(null, { ...env, BACKUPS: pages([]) }),
    ).rejects.toThrow('401')
    await expect(
      worker.scheduled(null, {
        ...env,
        RESEND_API_KEY: undefined,
        BACKUPS: pages(fresh()),
      }),
    ).rejects.toThrow('not set')
  })
})
