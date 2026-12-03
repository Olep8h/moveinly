import { describe, expect, it } from 'vitest'
import { createTracker } from './track'
import type { TrackerDeps } from './track'

interface Sent {
  url: string
  init: RequestInit
}

function tracker(overrides: Partial<TrackerDeps> = {}) {
  const sent: Sent[] = []
  let answer: () => Promise<Response> = () =>
    Promise.resolve(Response.json({ status: 'ok' }))
  let account: string | null = 'ann'
  let now = new Date('2026-12-02T10:00:00Z')
  const track = createTracker({
    fetch: (url, init) => {
      sent.push({ url: String(url), init })
      return answer()
    },
    account: () => account,
    now: () => now,
    ...overrides,
  })
  return {
    track,
    sent,
    answerWith: (next: () => Promise<Response>) => {
      answer = next
    },
    signIn: (id: string | null) => {
      account = id
    },
    setNow: (time: Date) => {
      now = time
    },
  }
}

/** Lets the request's promise chain run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('track', () => {
  it('posts the name alone for the remembered account, kept alive past the page', () => {
    const { track, sent } = tracker()
    track('room_drawn')
    expect(sent).toHaveLength(1)
    expect(sent[0].url).toBe('/api/events')
    expect(sent[0].init).toMatchObject({
      method: 'POST',
      keepalive: true,
      credentials: 'same-origin',
    })
    expect(new Headers(sent[0].init.headers).get('x-owner-id')).toBe('ann')
    expect(JSON.parse(String(sent[0].init.body))).toEqual({
      name: 'room_drawn',
    })
  })

  it('sends nothing for a guest', () => {
    const guest = tracker({ account: () => null })
    guest.track('room_drawn')
    guest.track('shop_opened')
    expect(guest.sent).toEqual([])
  })

  it('sends a once-only event once per page and account', () => {
    const { track, sent, signIn } = tracker()
    track('room_drawn')
    track('room_drawn')
    track('item_added')
    signIn('bob')
    track('room_drawn')
    expect(
      sent.map((request) => [
        new Headers(request.init.headers).get('x-owner-id'),
        JSON.parse(String(request.init.body)).name,
      ]),
    ).toEqual([
      ['ann', 'room_drawn'],
      ['ann', 'item_added'],
      ['bob', 'room_drawn'],
    ])
  })

  it('sends a daily event once per UTC day', () => {
    const { track, sent, setNow } = tracker()
    track('shop_opened')
    track('shop_opened')
    setNow(new Date('2026-12-02T23:59:00Z'))
    track('shop_opened')
    setNow(new Date('2026-12-03T00:01:00Z'))
    track('shop_opened')
    expect(sent).toHaveLength(2)
  })

  it('sends again after a request that did not get through', async () => {
    const { track, sent, answerWith } = tracker()
    answerWith(() => Promise.reject(new TypeError('offline')))
    track('room_drawn')
    await settle()
    answerWith(() => Promise.resolve(new Response(null, { status: 503 })))
    track('room_drawn')
    await settle()
    answerWith(() => Promise.resolve(Response.json({ status: 'ok' })))
    track('room_drawn')
    await settle()
    track('room_drawn')
    expect(sent).toHaveLength(3)
  })

  it('never throws, whatever fails', async () => {
    const throwing = tracker({
      fetch: () => {
        throw new Error('no fetch')
      },
    })
    expect(() => throwing.track('room_drawn')).not.toThrow()
    const noStorage = tracker({
      account: () => {
        throw new Error('storage blocked')
      },
    })
    expect(() => noStorage.track('room_drawn')).not.toThrow()
    const rejecting = tracker()
    rejecting.answerWith(() => Promise.reject(new Error('offline')))
    expect(() => rejecting.track('room_drawn')).not.toThrow()
    await settle()
  })
})
