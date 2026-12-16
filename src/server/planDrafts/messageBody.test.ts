import { describe, expect, it } from 'vitest'
import { requestBody } from './fixtures/request'
import { messageBody } from './messageBody'
import { draftPrompt } from './prompt'
import { readDraftRequest } from './request'
import type { DraftInput } from './request'

const inputOf = (body: Record<string, unknown> = {}) =>
  readDraftRequest({ ...requestBody(), ...body }) as DraftInput

const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean).sort()

describe('messageBody', () => {
  it('without the cache sends what the measurement sent: no system prompt, the text last', () => {
    const body = messageBody(inputOf())
    expect(body).not.toHaveProperty('system')
    expect(JSON.stringify(body)).not.toContain('cache_control')
    expect(body.messages[0].content.at(-1)?.text).toBe(draftPrompt(1000, 800))
  })
})

describe('messageBody with the cached instructions', () => {
  const cached = (body?: Record<string, unknown>) =>
    messageBody(inputOf(body), { cacheInstructions: true })

  it('marks one block to keep, the instructions, ahead of everything of the person', () => {
    const body = cached()
    expect(body.system).toHaveLength(1)
    expect(body.system?.[0]).toMatchObject({
      type: 'text',
      cache_control: { type: 'ephemeral' },
    })
    expect(JSON.stringify(body.messages)).not.toContain('cache_control')
  })

  it('keeps the kept part the same to the letter for another picture and another language', () => {
    const other = readDraftRequest({ ...requestBody(), locale: 'cs' })
    if (!other) throw new Error('request refused')
    const changed = {
      ...other,
      width: 1234,
      height: 567,
    }
    const system = JSON.stringify(cached().system)
    expect(
      JSON.stringify(messageBody(changed, { cacheInstructions: true }).system),
    ).toBe(system)
    // What the person's own request carries never reaches the shared part.
    expect(system).not.toMatch(/1000|800 |English|Czech/)
  })

  it('says the same words as without the cache, only in another order', () => {
    const body = cached({ locale: 'cs' })
    const last = String(body.messages[0].content.at(-1)?.text)
    expect(wordsOf(`${body.system?.[0].text} ${last}`)).toEqual(
      wordsOf(draftPrompt(1000, 800, 'cs')),
    )
    expect(last).toContain('(1000 × 800)')
    expect(last).toContain("Write every warning's text in Czech.")
  })

  it('sends the pictures and the settings as without it', () => {
    const { messages: plain, ...settings } = messageBody(inputOf())
    const body = cached()
    expect(body).toMatchObject(settings)
    expect(body.messages[0].content.slice(0, -1)).toEqual(
      plain[0].content.slice(0, -1),
    )
  })
})
