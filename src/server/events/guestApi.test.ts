import { describe, expect, it } from 'vitest'
import { memoryCounter } from './fixtures/memoryCounter'
import { MAX_GUEST_BODY_BYTES, answerGuestEvents, isPhone } from './guestApi'
import { GUEST_STEP_KEYS } from './guestSteps'

const ORIGIN = 'https://app.test'
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const DESKTOP =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
const now = () => new Date('2026-12-16T23:59:00Z')

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}/api/events/guest`, {
    method: 'POST',
    headers: { origin: ORIGIN, 'user-agent': DESKTOP, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
const body = { locale: 'cs', steps: ['home_viewed', 'cta_clicked:home-style'] }

describe('POST /api/events/guest', () => {
  it('counts the steps of a visit on the day by UTC', async () => {
    const { counter } = memoryCounter()
    const response = await answerGuestEvents(
      post(body, { 'user-agent': IPHONE }),
      { counter, limiter: null, now },
    )
    expect(response.status).toBe(204)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await counter.counts()).toMatchObject([
      { day: '2026-12-16', step: 'home_viewed', locale: 'cs', phone: true },
      { step: 'cta_clicked:home-style', visits: 1 },
    ])
  })

  it('refuses what is not a visit of this app', async () => {
    const { counter, data } = memoryCounter()
    const context = { counter, limiter: null, now }
    for (const wrong of [
      'not json',
      {},
      { ...body, steps: [] },
      { ...body, steps: ['plan_saved'] },
      { ...body, steps: ['quiz_round_done:77'] },
      { ...body, locale: 'de' },
      { ...body, plan: {} },
    ])
      expect((await answerGuestEvents(post(wrong), context)).status).toBe(400)
    const elsewhere = post(body, { origin: 'https://other.test' })
    expect((await answerGuestEvents(elsewhere, context)).status).toBe(403)
    const large = post('x'.repeat(MAX_GUEST_BODY_BYTES + 1))
    expect((await answerGuestEvents(large, context)).status).toBe(413)
    const read = new Request(`${ORIGIN}/api/events/guest`)
    expect((await answerGuestEvents(read, context)).status).toBe(405)
    expect(data.size).toBe(0)
  })

  it('has room for every step there is', async () => {
    const { counter } = memoryCounter()
    const all = post({ locale: 'en', steps: [...GUEST_STEP_KEYS] })
    const response = await answerGuestEvents(all, {
      counter,
      limiter: null,
      now,
    })
    expect(response.status).toBe(204)
    expect(await counter.counts()).toHaveLength(GUEST_STEP_KEYS.size)
  })

  it('does not count a bot, and says nothing of it', async () => {
    const { counter, data } = memoryCounter()
    for (const agent of [
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 HeadlessChrome/130.0.0.0 Safari/537.36',
      '',
    ]) {
      const response = await answerGuestEvents(
        post(body, { 'user-agent': agent }),
        { counter, limiter: null, now },
      )
      expect(response.status).toBe(204)
    }
    expect(data.size).toBe(0)
  })

  it('does not count our own checks: the header, or the mark in the browser name', async () => {
    const { counter, data } = memoryCounter()
    const checks: Record<string, string>[] = [
      { 'x-moveinly-check': '1', 'user-agent': IPHONE },
      { 'user-agent': `${IPHONE} moveinly-check` },
    ]
    for (const headers of checks) {
      const response = await answerGuestEvents(post(body, headers), {
        counter,
        limiter: null,
        now,
      })
      expect(response.status).toBe(204)
    }
    expect(data.size).toBe(0)
  })

  it('holds an address that reports too much, and goes on without a limiter', async () => {
    const { counter } = memoryCounter()
    const keys: string[] = []
    const held = await answerGuestEvents(
      post(body, { 'cf-connecting-ip': '192.0.2.1' }),
      {
        counter,
        now,
        limiter: {
          limit: ({ key }) => {
            keys.push(key)
            return Promise.resolve({ success: false })
          },
        },
      },
    )
    expect(held.status).toBe(429)
    expect(keys).toEqual(['192.0.2.1'])
    const down = await answerGuestEvents(post(body), {
      counter,
      now,
      limiter: { limit: () => Promise.reject(new Error('down')) },
    })
    expect(down.status).toBe(204)
  })

  it('says when there is no counter, or it does not answer', async () => {
    const none = { counter: null, limiter: null, now }
    expect((await answerGuestEvents(post(body), none)).status).toBe(503)
    const { counter } = memoryCounter()
    const failing = {
      counter: { ...counter, add: () => Promise.reject(new Error('down')) },
      limiter: null,
      now,
    }
    expect((await answerGuestEvents(post(body), failing)).status).toBe(503)
  })
})

describe('isPhone', () => {
  it('goes by the hint where there is one, else by the name', () => {
    const of = (headers: Record<string, string>) =>
      isPhone(new Headers(headers))
    expect(of({ 'sec-ch-ua-mobile': '?1' })).toBe(true)
    expect(of({ 'sec-ch-ua-mobile': '?0', 'user-agent': IPHONE })).toBe(false)
    expect(of({ 'user-agent': IPHONE })).toBe(true)
    expect(of({ 'user-agent': DESKTOP })).toBe(false)
  })
})
