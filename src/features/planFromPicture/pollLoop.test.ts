import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startPolling } from './pollLoop'
import type { DraftStatus } from './remote'

const running: DraftStatus = {
  state: 'running',
  phase: 'thinking',
  rooms: 0,
  openings: 0,
  startedAt: '',
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function deferred() {
  let resolve: (status: DraftStatus) => void = () => {}
  const promise = new Promise<DraftStatus>((r) => (resolve = r))
  return { promise, resolve }
}

describe('following a reading', () => {
  it('is one chain: asking "now" while a request is out starts no second one', async () => {
    const answers: Array<ReturnType<typeof deferred>> = []
    const ask = vi.fn(() => {
      const next = deferred()
      answers.push(next)
      return next.promise
    })
    const seen: DraftStatus[] = []
    const poll = startPolling({
      ask,
      every: 1500,
      onStatus: (status) => void seen.push(status),
      onMiss: () => {},
    })
    expect(ask).toHaveBeenCalledTimes(1)
    poll.now() // the browser is back online while the first request is out
    poll.now()
    expect(ask).toHaveBeenCalledTimes(1)
    answers[0].resolve(running)
    await vi.advanceTimersByTimeAsync(0)
    // The answer came: one wait, then one request.
    await vi.advanceTimersByTimeAsync(1499)
    expect(ask).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(ask).toHaveBeenCalledTimes(2)
    expect(seen).toEqual([running])
    poll.stop()
  })
  it('asks at once when told to while it waits, and keeps one wait after', async () => {
    const ask = vi.fn(() => Promise.resolve(running))
    const poll = startPolling({
      ask,
      every: 1500,
      onStatus: () => {},
      onMiss: () => {},
    })
    await vi.advanceTimersByTimeAsync(0)
    poll.now()
    await vi.advanceTimersByTimeAsync(0)
    expect(ask).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1500)
    expect(ask).toHaveBeenCalledTimes(3)
    poll.stop()
  })
  it('stops at an answer that is not "running", and after stop', async () => {
    const ask = vi.fn(() => Promise.resolve<DraftStatus>({ state: 'gone' }))
    startPolling({ ask, every: 1500, onStatus: () => {}, onMiss: () => {} })
    await vi.advanceTimersByTimeAsync(5000)
    expect(ask).toHaveBeenCalledTimes(1)
  })
  it('counts a miss and keeps asking', async () => {
    let misses = 0
    const ask = vi.fn(() => Promise.reject(new Error('offline')))
    const poll = startPolling({
      ask,
      every: 1500,
      onStatus: () => {},
      onMiss: () => void misses++,
    })
    await vi.advanceTimersByTimeAsync(3000)
    expect(misses).toBe(3)
    poll.stop()
    await vi.advanceTimersByTimeAsync(3000)
    expect(misses).toBe(3)
  })
})
