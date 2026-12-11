import { describe, expect, it, vi } from 'vitest'
import { aiRequestMail, notifyAiRequest } from './notify'
import type { AiAccessRow } from './store'

const ACCESS: AiAccessRow = {
  ownerId: 'user-1',
  email: 'ann@example.com',
  note: 'A new flat in Brno',
  status: 'requested',
  granted: 0,
  used: 0,
  requestedAt: new Date('2026-12-06T10:00:00Z'),
  decidedAt: null,
}

describe('aiRequestMail', () => {
  it('names the address, the note and the way to the list, nothing else', () => {
    const mail = aiRequestMail(ACCESS, 'https://moveinly.example')
    expect(mail.subject).toBe(
      'Plan from a picture: access asked by ann@example.com',
    )
    expect(mail.text).toBe(
      [
        'Address: ann@example.com',
        'Note: A new flat in Brno',
        '',
        'Approve or reject: https://moveinly.example/admin/ai-requests',
      ].join('\n'),
    )
    expect(mail.text).not.toContain('user-1')
  })

  it('says when there is no note', () => {
    expect(
      aiRequestMail({ ...ACCESS, note: null }, 'https://m.example').text,
    ).toContain('Note: (none)')
  })
})

describe('notifyAiRequest', () => {
  it('sends the mail to the owner through Resend', async () => {
    const fetchStub = vi.fn<typeof fetch>(() =>
      Promise.resolve(new Response('{}')),
    )
    await notifyAiRequest(ACCESS, {
      apiKey: 're_test',
      to: 'owner@example.com',
      from: 'moveinly <noreply@m.example>',
      origin: 'https://moveinly.example',
      fetch: fetchStub,
    })
    const [url, init] = fetchStub.mock.calls[0]
    expect(String(url)).toBe('https://api.resend.com/emails')
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>
    expect(body.to).toEqual(['owner@example.com'])
    expect(body.subject).toContain('ann@example.com')
  })

  it('sends nothing without the secrets', async () => {
    const fetchStub = vi.fn<typeof fetch>()
    await notifyAiRequest(ACCESS, {
      apiKey: null,
      to: 'owner@example.com',
      from: 'moveinly <noreply@m.example>',
      origin: 'https://m.example',
      fetch: fetchStub,
    })
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('rejects when Resend refuses', async () => {
    await expect(
      notifyAiRequest(ACCESS, {
        apiKey: 're_test',
        to: 'owner@example.com',
        from: 'moveinly <noreply@m.example>',
        origin: 'https://m.example',
        fetch: () => Promise.resolve(new Response('', { status: 500 })),
      }),
    ).rejects.toThrow('Resend answered 500')
  })
})
