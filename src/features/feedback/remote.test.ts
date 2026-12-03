import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchFeedbackContext, sendFeedback } from './remote'
import type { FeedbackData } from '#/server/feedback/schema'

const DATA: FeedbackData = {
  topic: 'bug',
  message: 'It broke',
  page: '/catalog',
  locale: 'en',
  width: 1440,
  height: 900,
  dpr: 2,
  build: '2cc1743',
}

function stubFetch(answer: () => Promise<Response>) {
  const fetchStub = vi.fn<typeof fetch>(answer)
  vi.stubGlobal('fetch', fetchStub)
  return fetchStub
}

const answer = (status: number, name: string) => () =>
  Promise.resolve(Response.json({ status: name }, { status }))

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('sendFeedback', () => {
  it('posts the fields as `data` and the screenshot as a file of a multipart body', async () => {
    const fetchStub = stubFetch(answer(201, 'ok'))
    const screenshot = new File([new Uint8Array([1, 2, 3])], 'shot.png', {
      type: 'image/png',
    })
    expect(await sendFeedback({ data: DATA, screenshot, token: null })).toBe(
      'ok',
    )
    const [url, init] = fetchStub.mock.calls[0]
    expect(url).toBe('/api/feedback')
    expect(init?.method).toBe('POST')
    const body = init?.body as FormData
    expect(JSON.parse(String(body.get('data')))).toEqual(DATA)
    expect((body.get('screenshot') as File).size).toBe(3)
    expect(new Headers(init?.headers).has('x-turnstile-token')).toBe(false)
  })

  it('sends a guest’s proof in its header, and no file part without a screenshot', async () => {
    const fetchStub = stubFetch(answer(201, 'ok'))
    await sendFeedback({ data: DATA, screenshot: null, token: 'proof' })
    const init = fetchStub.mock.calls[0][1]
    expect(new Headers(init?.headers).get('x-turnstile-token')).toBe('proof')
    expect((init?.body as FormData).has('screenshot')).toBe(false)
  })

  it('names each refusal the server gives', async () => {
    const cases: Array<[number, string, string]> = [
      [403, 'not-a-person', 'not-a-person'],
      [403, 'forbidden', 'unavailable'],
      [413, 'too-large', 'too-large'],
      [429, 'slow-down', 'slow-down'],
      [400, 'invalid', 'invalid'],
      [503, 'unavailable', 'unavailable'],
      [500, 'whatever', 'unavailable'],
    ]
    for (const [status, name, result] of cases) {
      stubFetch(answer(status, name))
      expect(
        await sendFeedback({ data: DATA, screenshot: null, token: null }),
      ).toBe(result)
    }
  })

  it('is "unavailable" when the network fails or the answer is not ours', async () => {
    stubFetch(() => Promise.reject(new TypeError('offline')))
    expect(
      await sendFeedback({ data: DATA, screenshot: null, token: null }),
    ).toBe('unavailable')
    stubFetch(() => Promise.resolve(new Response('<html>', { status: 201 })))
    expect(
      await sendFeedback({ data: DATA, screenshot: null, token: null }),
    ).toBe('unavailable')
  })
})

describe('fetchFeedbackContext', () => {
  it('gives the visitor’s country', async () => {
    stubFetch(() => Promise.resolve(Response.json({ country: 'PL' })))
    expect(await fetchFeedbackContext()).toEqual({ country: 'PL' })
  })

  it('gives no country when it cannot be had', async () => {
    stubFetch(() => Promise.resolve(new Response('nope', { status: 503 })))
    expect(await fetchFeedbackContext()).toEqual({ country: null })
    stubFetch(() => Promise.resolve(Response.json({ country: 42 })))
    expect(await fetchFeedbackContext()).toEqual({ country: null })
  })
})
