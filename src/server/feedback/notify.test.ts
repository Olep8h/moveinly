import { describe, expect, it, vi } from 'vitest'
import { notifyOwner } from './notify'
import type { FeedbackRow } from './store'

const ROW: FeedbackRow = {
  id: '6f1c1f9e-3f7a-4c55-9d43-1b8f9f1f2a10',
  ownerId: 'user-1',
  createdAt: new Date('2026-12-03T10:00:00Z'),
  topic: 'country',
  country: 'PL',
  shops: 'IKEA, Agata',
  message: 'Sofas from IKEA Poland, please.',
  replyEmail: 'ann@example.com',
  page: '/catalog',
  locale: 'en',
  viewportW: 1440,
  viewportH: 900,
  dpr: 2,
  build: '2cc1743',
  screenshotKey: 'feedback/6f1c1f9e-3f7a-4c55-9d43-1b8f9f1f2a10',
  screenshotAt: new Date('2026-12-03T10:00:00Z'),
  doneAt: null,
}

const OPTIONS = {
  apiKey: 're_test',
  to: 'owner@example.com',
  from: 'moveinly <noreply@moveinly.example>',
  origin: 'https://moveinly.example',
}

function stubFetch(status = 200) {
  return vi.fn<typeof fetch>(() =>
    Promise.resolve(new Response('{"id":"x"}', { status })),
  )
}

/** The one request the stub was given: its address, its init and the parsed JSON body. */
function sent(fetchStub: ReturnType<typeof stubFetch>) {
  expect(fetchStub).toHaveBeenCalledTimes(1)
  const [url, init] = fetchStub.mock.calls[0]
  return {
    url: String(url),
    init: init ?? {},
    body: JSON.parse(String(init?.body)) as {
      from: string
      to: string[]
      subject: string
      text: string
      reply_to?: unknown
      attachments?: unknown
    },
  }
}

describe('notifyOwner', () => {
  it('posts the message to Resend from the configured sender to the owner', async () => {
    const fetchStub = stubFetch()
    await notifyOwner(ROW, { ...OPTIONS, fetch: fetchStub })
    const { url, init, body } = sent(fetchStub)
    expect(url).toBe('https://api.resend.com/emails')
    expect(init.method).toBe('POST')
    const headers = new Headers(init.headers)
    expect(headers.get('authorization')).toBe('Bearer re_test')
    expect(headers.get('content-type')).toBe('application/json')
    expect(body.from).toBe('moveinly <noreply@moveinly.example>')
    expect(body.to).toEqual(['owner@example.com'])
    expect(body.subject).toBe('Feedback: country (PL)')
  })

  it('writes the page, the language, the first lines and a link to the list', async () => {
    const fetchStub = stubFetch()
    await notifyOwner(ROW, { ...OPTIONS, fetch: fetchStub })
    const { text } = sent(fetchStub).body
    expect(text).toContain('Sofas from IKEA Poland, please.')
    expect(text).toContain('/catalog')
    expect(text).toContain('en')
    expect(text).toContain('https://moveinly.example/admin/feedback')
  })

  it('keeps only the first 500 characters of a long message', async () => {
    const fetchStub = stubFetch()
    const message = `${'a'.repeat(500)}${'z'.repeat(100)}`
    await notifyOwner({ ...ROW, message }, { ...OPTIONS, fetch: fetchStub })
    const { text } = sent(fetchStub).body
    expect(text).toContain('a'.repeat(500))
    expect(text).not.toContain('z')
  })

  it('names a topic without a country by the topic alone', async () => {
    const fetchStub = stubFetch()
    await notifyOwner(
      { ...ROW, topic: 'bug', country: null, shops: null },
      { ...OPTIONS, fetch: fetchStub },
    )
    expect(sent(fetchStub).body.subject).toBe('Feedback: bug')
  })

  it('carries no reply address, no shops and no screenshot (the privacy text)', async () => {
    const fetchStub = stubFetch()
    await notifyOwner(ROW, { ...OPTIONS, fetch: fetchStub })
    const { body } = sent(fetchStub)
    expect(body.reply_to).toBeUndefined()
    expect(body.attachments).toBeUndefined()
    const all = JSON.stringify(body)
    expect(all).not.toContain('ann@example.com')
    expect(all).not.toContain('Agata')
    expect(all).not.toContain('feedback/6f1c1f9e')
    expect(all).not.toContain('user-1')
  })

  it('rejects when Resend does not answer 2xx', async () => {
    await expect(
      notifyOwner(ROW, { ...OPTIONS, fetch: stubFetch(422) }),
    ).rejects.toThrow('422')
  })

  it('sends nothing without a key or an address', async () => {
    const fetchStub = stubFetch()
    await notifyOwner(ROW, { ...OPTIONS, apiKey: null, fetch: fetchStub })
    await notifyOwner(ROW, { ...OPTIONS, apiKey: '', fetch: fetchStub })
    await notifyOwner(ROW, { ...OPTIONS, to: null, fetch: fetchStub })
    await notifyOwner(ROW, { ...OPTIONS, to: ' ', fetch: fetchStub })
    expect(fetchStub).not.toHaveBeenCalled()
  })
})
