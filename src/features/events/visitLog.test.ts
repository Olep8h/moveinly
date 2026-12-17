import { describe, expect, it } from 'vitest'
import { createVisitLog } from './visitLog'
import type { VisitLogDeps } from './visitLog'

function log(overrides: Partial<VisitLogDeps> = {}) {
  const sent: { url: string; body: unknown }[] = []
  const state = {
    account: null as string | null,
    isTaken: true,
    now: new Date('2026-12-16T10:00:00Z'),
  }
  const visit = createVisitLog({
    send: (url, body) => {
      if (state.isTaken) sent.push({ url, body: JSON.parse(body) })
      return state.isTaken
    },
    account: () => state.account,
    locale: () => 'cs',
    now: () => state.now,
    ...overrides,
  })
  return { ...visit, sent, state }
}

describe('a visit without an account', () => {
  it('sends nothing until it ends, then all of it in one request', () => {
    const visit = log()
    visit.noteStep('home_viewed')
    visit.noteStep('cta_clicked', 'home-style')
    visit.noteStep('quiz_started')
    expect(visit.sent).toEqual([])
    visit.flush()
    visit.flush()
    expect(visit.sent).toEqual([
      {
        url: '/api/events/guest',
        body: {
          locale: 'cs',
          steps: [
            'home_viewed',
            'cta_clicked',
            'cta_clicked:home-style',
            'quiz_started',
          ],
        },
      },
    ])
  })

  it('counts a step once a page, its name once for all its details', () => {
    const visit = log()
    visit.noteStep('quiz_round_done', '1')
    visit.noteStep('quiz_round_done', '1')
    visit.flush()
    visit.noteStep('quiz_round_done', '1')
    visit.noteStep('quiz_round_done', '2')
    visit.flush()
    expect(visit.sent.map(({ body }) => body)).toMatchObject([
      { steps: ['quiz_round_done', 'quiz_round_done:1'] },
      { steps: ['quiz_round_done:2'] },
    ])
  })

  it('is silent for somebody signed in, and for an account it cannot read', () => {
    const visit = log()
    visit.state.account = 'ann'
    visit.noteStep('home_viewed')
    visit.flush()
    expect(visit.sent).toEqual([])
    const blocked = log({
      account: () => {
        throw new Error('storage blocked')
      },
    })
    expect(() => blocked.noteStep('home_viewed')).not.toThrow()
  })

  it('still sends the steps before a sign-in once somebody is signed in', () => {
    const visit = log()
    visit.noteStep('signup_started', 'email')
    visit.state.account = 'ann'
    visit.track('email_confirmed')
    visit.flush()
    expect(visit.sent.map(({ url }) => url)).toEqual([
      '/api/events/guest',
      '/api/events',
    ])
  })
})

describe("an account's events", () => {
  it('go together for the account, named in the body', () => {
    const visit = log()
    visit.state.account = 'ann'
    visit.track('returned')
    visit.track('room_drawn')
    visit.track('room_drawn')
    visit.flush()
    expect(visit.sent).toEqual([
      {
        url: '/api/events',
        body: { ownerId: 'ann', names: ['returned', 'room_drawn'] },
      },
    ])
  })

  it('are not noted for a guest', () => {
    const visit = log()
    visit.track('room_drawn')
    visit.flush()
    expect(visit.sent).toEqual([])
  })

  it('are noted once a page, a daily one once a UTC day', () => {
    const visit = log()
    visit.state.account = 'ann'
    visit.track('shop_opened')
    visit.track('room_drawn')
    visit.flush()
    visit.track('shop_opened')
    visit.track('room_drawn')
    visit.flush()
    expect(visit.sent).toHaveLength(1)
    visit.state.now = new Date('2026-12-17T00:01:00Z')
    visit.track('shop_opened')
    visit.flush()
    expect(visit.sent[1].body).toEqual({
      ownerId: 'ann',
      names: ['shop_opened'],
    })
  })

  it('never go out under another account', () => {
    const visit = log()
    visit.state.account = 'ann'
    visit.track('room_drawn')
    visit.state.account = 'bob'
    visit.track('room_drawn')
    visit.flush()
    expect(visit.sent.map(({ body }) => body)).toEqual([
      { ownerId: 'ann', names: ['room_drawn'] },
      { ownerId: 'bob', names: ['room_drawn'] },
    ])
  })

  it('are handed over before a sign-out, or dropped when the account closes', () => {
    const visit = log()
    visit.state.account = 'ann'
    visit.track('room_drawn')
    expect(visit.takeAccount()).toEqual([
      JSON.stringify({ ownerId: 'ann', names: ['room_drawn'] }),
    ])
    visit.track('item_added')
    visit.dropAccount()
    visit.flush()
    expect(visit.sent).toEqual([])
  })
})

it('keeps what the browser did not take, for the next time', () => {
  const visit = log()
  visit.noteStep('home_viewed')
  visit.state.isTaken = false
  visit.flush()
  visit.state.isTaken = true
  visit.flush()
  expect(visit.sent).toHaveLength(1)
})

it('never throws, whatever fails', () => {
  const visit = log({
    send: () => {
      throw new Error('no beacon')
    },
  })
  visit.noteStep('home_viewed')
  expect(() => visit.flush()).not.toThrow()
})
