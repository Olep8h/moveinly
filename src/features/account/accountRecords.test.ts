import { describe, expect, it } from 'vitest'
import { accountRecordsOf } from './accountRecords'

function recording(status: number) {
  const sent: Array<{ url: string; init: RequestInit }> = []
  const send = (url: string, init: RequestInit) => {
    sent.push({ url, init })
    return Promise.resolve(Response.json({ status: 'x' }, { status }))
  }
  return { sent, send }
}

describe('accountRecordsOf', () => {
  it("removes the account's events, messages and access requests, naming the account", async () => {
    const { sent, send } = recording(200)
    const records = accountRecordsOf('ann', send)
    await records.removeEvents()
    await records.removeFeedback()
    await records.removeAiAccess()
    expect(sent.map((request) => [request.url, request.init.method])).toEqual([
      ['/api/events', 'DELETE'],
      ['/api/feedback/mine', 'DELETE'],
      ['/api/ai-access', 'DELETE'],
    ])
    for (const request of sent) {
      expect(new Headers(request.init.headers).get('x-owner-id')).toBe('ann')
      expect(request.init.credentials).toBe('same-origin')
    }
  })

  it('rejects when the server did not remove them', async () => {
    for (const status of [401, 409, 503]) {
      const { send } = recording(status)
      const records = accountRecordsOf('ann', send)
      await expect(records.removeEvents()).rejects.toThrow()
      await expect(records.removeFeedback()).rejects.toThrow()
      await expect(records.removeAiAccess()).rejects.toThrow()
    }
  })

  it('rejects when the request cannot be made', async () => {
    const records = accountRecordsOf('ann', () =>
      Promise.reject(new TypeError('offline')),
    )
    await expect(records.removeEvents()).rejects.toThrow()
  })
})
