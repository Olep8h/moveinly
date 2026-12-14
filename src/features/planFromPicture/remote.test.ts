import { afterEach, describe, expect, it, vi } from 'vitest'
import { DraftsUnreachableError, planDraftsOf } from './remote'

function answer(status: number, json: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json(json, { status }))),
  )
}
afterEach(() => vi.unstubAllGlobals())

const remote = planDraftsOf('ann')
const body = { tiles: [], width: 10, height: 10 }

describe('starting a reading', () => {
  it('names a refusal, too many starts included', async () => {
    answer(429, { status: 'slow-down' })
    expect(await remote.start(body)).toEqual({ ok: false, reason: 'slow-down' })
    answer(403, { status: 'no-attempts' })
    expect(await remote.start(body)).toEqual({
      ok: false,
      reason: 'no-attempts',
    })
  })
})

describe('the request', () => {
  it('names the language the model should write its notes in', async () => {
    answer(202, { id: 'g1', attemptsLeft: 4 })
    await remote.start(body)
    await remote.start({ ...body, locale: 'cs' })
    const sent = vi
      .mocked(fetch)
      .mock.calls.map(([, init]) => JSON.parse(String(init?.body)) as unknown)
    expect(sent).toEqual([
      { ...body, locale: 'en' },
      { ...body, locale: 'cs' },
    ])
  })
})

describe('following a reading', () => {
  it('says when the session ended or another account is signed in, not that the connection is lost', async () => {
    answer(401, { status: 'signed-out' })
    expect(await remote.status('g1')).toEqual({
      state: 'session',
      reason: 'signed-out',
    })
    answer(409, { status: 'other-user' })
    expect(await remote.status('g1')).toEqual({
      state: 'session',
      reason: 'other-user',
    })
  })
  it('a reading that is not there is gone; a server error is a miss', async () => {
    answer(404, { status: 'not-found' })
    expect(await remote.status('g1')).toEqual({ state: 'gone' })
    answer(503, { status: 'unavailable' })
    await expect(remote.status('g1')).rejects.toBeInstanceOf(
      DraftsUnreachableError,
    )
  })
})
