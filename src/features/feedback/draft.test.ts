import { describe, expect, it } from 'vitest'
import {
  MAX_MESSAGE_LENGTH,
  MAX_SCREENSHOT_BYTES,
  MAX_SHOPS_LENGTH,
} from '#/server/feedback/schema'
import { checkScreenshot, emptyDraft, validateFeedback } from './draft'
import type { FeedbackDraft } from './draft'
import type { SentData } from './sentContext'

const SENT: SentData = {
  page: '/catalog',
  locale: 'en',
  width: 1440,
  height: 900,
  dpr: 2,
  build: '2cc1743',
}

const DRAFT: FeedbackDraft = {
  ...emptyDraft(),
  topic: 'bug',
  message: 'The plan does not save.',
}

describe('validateFeedback', () => {
  it('gives the server’s fields for a good message', () => {
    expect(validateFeedback(DRAFT, SENT, 'account')).toEqual({
      ok: true,
      data: {
        ...SENT,
        topic: 'bug',
        message: 'The plan does not save.',
      },
    })
  })

  it('asks for a topic and a message', () => {
    const result = validateFeedback(emptyDraft(), SENT, 'account')
    expect(result).toEqual({
      ok: false,
      errors: { topic: 'missing', message: 'missing' },
    })
  })

  it('takes a message of white space as none', () => {
    const result = validateFeedback(
      { ...DRAFT, message: '  \n ' },
      SENT,
      'account',
    )
    expect(result).toEqual({ ok: false, errors: { message: 'missing' } })
  })

  it('refuses a message over the limit, as the server does', () => {
    const result = validateFeedback(
      { ...DRAFT, message: 'a'.repeat(MAX_MESSAGE_LENGTH + 1) },
      SENT,
      'account',
    )
    expect(result).toEqual({ ok: false, errors: { message: 'too-long' } })
    expect(
      validateFeedback(
        { ...DRAFT, message: 'a'.repeat(MAX_MESSAGE_LENGTH) },
        SENT,
        'account',
      ).ok,
    ).toBe(true)
  })

  it('asks for a country for the topic "country" only, and sends shops with it', () => {
    const country = { ...DRAFT, topic: 'country' as const, shops: 'IKEA' }
    expect(validateFeedback(country, SENT, 'account')).toEqual({
      ok: false,
      errors: { country: 'missing' },
    })
    expect(
      validateFeedback({ ...country, country: 'PL' }, SENT, 'account'),
    ).toEqual({
      ok: true,
      data: {
        ...SENT,
        topic: 'country',
        country: 'PL',
        shops: 'IKEA',
        message: 'The plan does not save.',
      },
    })
    // Left filled in after a change of topic: not sent.
    const other = validateFeedback(
      { ...DRAFT, country: 'PL', shops: 'IKEA' },
      SENT,
      'account',
    )
    expect(other.ok && other.data).not.toHaveProperty('country')
    expect(other.ok && other.data).not.toHaveProperty('shops')
  })

  it('refuses shops over the limit', () => {
    const result = validateFeedback(
      {
        ...DRAFT,
        topic: 'country',
        country: 'PL',
        shops: 'a'.repeat(MAX_SHOPS_LENGTH + 1),
      },
      SENT,
      'account',
    )
    expect(result).toEqual({ ok: false, errors: { shops: 'too-long' } })
  })

  it('makes the reply address optional for an account and required for a guest', () => {
    expect(validateFeedback(DRAFT, SENT, 'account').ok).toBe(true)
    expect(validateFeedback(DRAFT, SENT, 'guest')).toEqual({
      ok: false,
      errors: { replyEmail: 'missing' },
    })
    expect(
      validateFeedback(
        { ...DRAFT, replyEmail: 'ann@example.com' },
        SENT,
        'guest',
      ),
    ).toEqual({
      ok: true,
      data: {
        ...SENT,
        topic: 'bug',
        message: DRAFT.message,
        replyEmail: 'ann@example.com',
      },
    })
  })

  it('refuses a reply address that is not one', () => {
    expect(
      validateFeedback(
        { ...DRAFT, replyEmail: 'ann at home' },
        SENT,
        'account',
      ),
    ).toEqual({ ok: false, errors: { replyEmail: 'not-an-address' } })
  })
})

describe('checkScreenshot', () => {
  it('takes a PNG, JPEG or WebP picture up to 5 MB', () => {
    for (const type of ['image/png', 'image/jpeg', 'image/webp'])
      expect(checkScreenshot({ type, size: MAX_SCREENSHOT_BYTES })).toBe('ok')
  })

  it('refuses another kind of file', () => {
    expect(checkScreenshot({ type: 'application/pdf', size: 10 })).toBe(
      'wrong-type',
    )
    expect(checkScreenshot({ type: 'image/gif', size: 10 })).toBe('wrong-type')
    expect(checkScreenshot({ type: '', size: 10 })).toBe('wrong-type')
  })

  it('refuses a picture over 5 MB', () => {
    expect(
      checkScreenshot({ type: 'image/png', size: MAX_SCREENSHOT_BYTES + 1 }),
    ).toBe('too-large')
  })
})
