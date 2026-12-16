import { describe, expect, it, vi } from 'vitest'
import { createOneAtATime } from './oneAtATime'

/** A request that stays on its way until told how it ended. */
function request() {
  let end = { resolve: () => {}, reject: () => {} }
  const send = vi.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        end = { resolve, reject: () => reject(new Error('refused')) }
      }),
  )
  return { send, answer: () => end.resolve(), refuse: () => end.reject() }
}
const settled = () => new Promise((resolve) => setTimeout(resolve))

describe('createOneAtATime', () => {
  const list = { pages: 1 }

  it('sends one request for a list while it is on its way', () => {
    const once = createOneAtATime()
    const { send } = request()
    expect(once(list, send)).toBe(true)
    expect(once(list, send)).toBe(false)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('sends the next one after an answer, and after a refusal', async () => {
    const once = createOneAtATime()
    const first = request()
    once(list, first.send)
    first.answer()
    await settled()
    const second = request()
    expect(once(list, second.send)).toBe(true)
    second.refuse()
    await settled()
    expect(once(list, request().send)).toBe(true)
  })

  it('does not hold another list back, and an old answer does not free the new one', async () => {
    const once = createOneAtATime()
    const old = request()
    once(list, old.send)
    const filtered = { pages: 1 }
    expect(once(filtered, request().send)).toBe(true)
    old.answer()
    await settled()
    expect(once(filtered, request().send)).toBe(false)
  })
})
