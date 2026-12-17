import { afterEach, describe, expect, it } from 'vitest'
import { env } from 'cloudflare:workers'
import { anthropicKey, cachesInstructions, planDraftsEnabled } from './context'

afterEach(() => {
  delete env.PLAN_DRAFTS
  delete env.PLAN_DRAFTS_CACHE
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

describe('cachesInstructions', () => {
  it('is off unless the variable says "on"', () => {
    expect(cachesInstructions()).toBe(false)
    env.PLAN_DRAFTS_CACHE = 'off'
    expect(cachesInstructions()).toBe(false)
    env.PLAN_DRAFTS_CACHE = 'on'
    expect(cachesInstructions()).toBe(true)
  })
})
