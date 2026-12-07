import { afterEach, describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import { anthropicKey, planDraftsEnabled } from './context'

afterEach(() => {
  delete env.PLAN_DRAFTS
  delete env.ANTHROPIC_API_KEY
})

describe('planDraftsEnabled', () => {
  it('is on only with the switch on and a key', () => {
    expect(planDraftsEnabled()).toBe(false)
    env.PLAN_DRAFTS = 'on'
    expect(planDraftsEnabled()).toBe(false)
    env.ANTHROPIC_API_KEY = '  '
    expect(planDraftsEnabled()).toBe(false)
    env.ANTHROPIC_API_KEY = 'key'
    expect(planDraftsEnabled()).toBe(true)
    env.PLAN_DRAFTS = 'off'
    expect(planDraftsEnabled()).toBe(false)
    expect(anthropicKey()).toBe('key')
  })
})
