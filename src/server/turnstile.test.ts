import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from 'cloudflare:workers'
import { checkTurnstile } from './turnstile'

let asked: Array<{ url: string; body: Record<string, unknown> }>
/** Turnstile's own rule: a token is good once. */
let used: Set<string>

beforeEach(() => {
  asked = []
  used = new Set()
  env.TURNSTILE_SECRET = 'secret'
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Record<string, unknown>
    asked.push({ url, body })
    const token = String(body.response)
    const success = token === 'good' && !used.has(token)
    used.add(token)
    return Promise.resolve(
      Response.json(
        success
          ? { success: true }
          : { success: false, 'error-codes': ['timeout-or-duplicate'] },
      ),
    )
  })
})

afterEach(() => {
  delete env.TURNSTILE_SECRET
  vi.unstubAllGlobals()
})

const request = (headers: Record<string, string> = {}) =>
  new Request('https://app.test/api/feedback', { method: 'POST', headers })

describe('checkTurnstile', () => {
  it('asks Cloudflare with the secret, the token and the visitor', async () => {
    expect(
      await checkTurnstile(
        request({ 'x-turnstile-token': 'good', 'cf-connecting-ip': '1.2.3.4' }),
      ),
    ).toBe(true)
    expect(asked).toEqual([
      {
        url: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        body: { secret: 'secret', response: 'good', remoteip: '1.2.3.4' },
      },
    ])
  })

  it('refuses no token, a bad one, one used twice and one too long', async () => {
    expect(await checkTurnstile(request())).toBe(false)
    expect(await checkTurnstile(request({ 'x-turnstile-token': 'bad' }))).toBe(
      false,
    )
    expect(await checkTurnstile(request({ 'x-turnstile-token': 'good' }))).toBe(
      true,
    )
    expect(await checkTurnstile(request({ 'x-turnstile-token': 'good' }))).toBe(
      false,
    )
    expect(
      await checkTurnstile(request({ 'x-turnstile-token': 'x'.repeat(2049) })),
    ).toBe(false)
  })

  it('refuses when Cloudflare cannot be asked', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')))
    expect(await checkTurnstile(request({ 'x-turnstile-token': 'good' }))).toBe(
      false,
    )
  })

  it('lets everything through without a secret (local development, tests)', async () => {
    delete env.TURNSTILE_SECRET
    expect(await checkTurnstile(request())).toBe(true)
    expect(asked).toEqual([])
  })
})
