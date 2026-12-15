import { describe, expect, it } from 'vitest'
import { createAnswerHold } from './holdAnswer'

const PAGE = '/cs/account'
const API = '/api/catalogue'

/** A hold over a stand-in for the runtime's `waitUntil`: what it was given, in order. */
function setUp() {
  const held: Promise<unknown>[] = []
  return { held, hold: createAnswerHold((promise) => void held.push(promise)) }
}

const isSettled = (promise: Promise<unknown>) =>
  Promise.race([
    promise.then(() => true),
    new Promise<false>((done) => setTimeout(() => done(false), 5)),
  ])

describe('createAnswerHold', () => {
  it('gives the answer on as it is', async () => {
    const { hold } = setUp()
    const answer = new Response('page')
    expect(await hold(PAGE, Promise.resolve(answer))).toBe(answer)
  })

  it('holds the Worker only until the answer is there, not until its body is read', async () => {
    const { hold, held } = setUp()
    let give: (answer: Response) => void = () => undefined
    const answer = hold(PAGE, new Promise((done) => (give = done)))
    expect(held).toHaveLength(1)
    expect(await isSettled(held[0])).toBe(false)
    const endless = new ReadableStream()
    give(new Response(endless))
    await answer
    expect(await isSettled(held[0])).toBe(true)
  })

  it('holds every page: each has code of its own to load', async () => {
    const { hold, held } = setUp()
    await hold('/style', Promise.resolve(new Response()))
    await hold(PAGE, Promise.resolve(new Response()))
    expect(held).toHaveLength(2)
  })

  it("holds an app's request only until the isolate has answered once", async () => {
    const { hold, held } = setUp()
    let give: (answer: Response) => void = () => undefined
    const first = hold(API, new Promise((done) => (give = done)))
    await hold('/_serverFn/abc', Promise.reject(new Error('x'))).catch(() => 0)
    expect(held).toHaveLength(2)
    give(new Response())
    await first
    await hold(API, Promise.resolve(new Response()))
    expect(held).toHaveLength(2)
  })

  it('passes a failure on to the caller, and the Worker waits for nothing more', async () => {
    const { hold, held } = setUp()
    const failure = new Error('no page')
    await expect(hold(PAGE, Promise.reject(failure))).rejects.toBe(failure)
    await expect(held[0]).resolves.toBeUndefined()
  })
})
