import { describe, expect, it } from 'vitest'
import { IMAGE_TYPES } from '#/server/images/api'
import {
  FEEDBACK_TOPICS,
  SCREENSHOT_TYPES,
  feedbackSchema,
  feedbackSchemaFor,
} from './schema'
import type { FeedbackInput } from './schema'

const message: FeedbackInput = {
  topic: 'how',
  message: '  How do I draw a balcony?  ',
  page: '/cs/editor',
  locale: 'cs',
  width: 390,
  height: 844,
  dpr: 3,
  build: 'abc1234+',
}

describe('feedbackSchema', () => {
  it('has the topics in the order the form shows them', () => {
    expect(FEEDBACK_TOPICS).toEqual(['country', 'kind', 'how', 'bug', 'other'])
  })

  it('takes the kinds of screenshots the server can check', () => {
    expect([...SCREENSHOT_TYPES]).toEqual([...IMAGE_TYPES])
  })

  it('trims the text, and takes an empty field as none', () => {
    const parsed = feedbackSchema.parse({
      ...message,
      replyEmail: ' ',
      shops: '',
    })
    expect(parsed.message).toBe('How do I draw a balcony?')
    expect(parsed.replyEmail).toBeUndefined()
    expect(parsed.shops).toBeUndefined()
  })

  it('needs a country for the topic country, in capitals, and drops it for another topic', () => {
    expect(
      feedbackSchema.safeParse({ ...message, topic: 'country' }).success,
    ).toBe(false)
    expect(
      feedbackSchema.parse({ ...message, topic: 'country', country: 'sk ' })
        .country,
    ).toBe('SK')
    const other = feedbackSchema.parse({
      ...message,
      country: 'SK',
      shops: 'Möbelix',
    })
    expect(other.country).toBeUndefined()
    expect(other.shops).toBeUndefined()
  })

  it('keeps the shops to 300 characters and the message to 4000', () => {
    const base = { ...message, topic: 'country', country: 'PL' } as const
    expect(
      feedbackSchema.safeParse({ ...base, shops: 'x'.repeat(301) }).success,
    ).toBe(false)
    expect(
      feedbackSchema.safeParse({ ...base, message: 'x'.repeat(4001) }).success,
    ).toBe(false)
  })

  it('takes a page path only', () => {
    for (const page of ['/', '/projects/abc', '/cs/catalog'])
      expect(feedbackSchema.safeParse({ ...message, page }).success).toBe(true)
    for (const page of ['editor', '/catalog?kind=sofa', '/a b', ''])
      expect(feedbackSchema.safeParse({ ...message, page }).success, page).toBe(
        false,
      )
  })

  it('asks a guest for a reply address, an account not', () => {
    expect(feedbackSchemaFor('account').safeParse(message).success).toBe(true)
    const guest = feedbackSchemaFor('guest').safeParse(message)
    expect(guest.success).toBe(false)
    expect(guest.error?.issues.map((issue) => issue.path)).toEqual([
      ['replyEmail'],
    ])
    expect(
      feedbackSchemaFor('guest').safeParse({
        ...message,
        replyEmail: 'guest@example.com',
      }).success,
    ).toBe(true)
  })
})
