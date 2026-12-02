import { describe, expect, it } from 'vitest'
import { createAccountKnowledge } from './accountKnown'
import type { PullOutcome } from './sync'

/** A pull that answers when the test says so. */
function controlledPulls() {
  const calls: Array<{ ownerId: string; answer: (o: PullOutcome) => void }> = []
  const pullOf = (ownerId: string) =>
    new Promise<PullOutcome>((resolve) => {
      calls.push({ ownerId, answer: resolve })
    })
  return { calls, pullOf }
}

describe('createAccountKnowledge', () => {
  it("is not known before a pull, and known once one brought the account's projects in", async () => {
    const { calls, pullOf } = controlledPulls()
    const knowledge = createAccountKnowledge(pullOf)
    expect(knowledge.isKnown('ann')).toBe(false)
    const known = knowledge.ensureKnown('ann')
    expect(knowledge.isKnown('ann')).toBe(false)
    calls[0].answer('not-sent')
    expect(await known).toBe(true)
    expect(knowledge.isKnown('ann')).toBe(true)
    expect(knowledge.isKnown('bob')).toBe(false)
  })

  it('shares a pull that is on its way instead of starting another', async () => {
    const { calls, pullOf } = controlledPulls()
    const knowledge = createAccountKnowledge(pullOf)
    const first = knowledge.pull('ann')
    const second = knowledge.ensureKnown('ann')
    expect(calls).toHaveLength(1)
    calls[0].answer('done')
    expect(await first).toBe('done')
    expect(await second).toBe(true)
    // Known: asking again needs no pull, but an explicit pull still goes.
    expect(await knowledge.ensureKnown('ann')).toBe(true)
    expect(calls).toHaveLength(1)
    void knowledge.pull('ann')
    expect(calls).toHaveLength(2)
  })

  it('stays unknown after a pull that could not reach the account, and asks again next time', async () => {
    const { calls, pullOf } = controlledPulls()
    const knowledge = createAccountKnowledge(pullOf)
    const first = knowledge.ensureKnown('ann')
    calls[0].answer('offline')
    expect(await first).toBe(false)
    expect(knowledge.isKnown('ann')).toBe(false)
    const again = knowledge.ensureKnown('ann')
    expect(calls).toHaveLength(2)
    calls[1].answer('done')
    expect(await again).toBe(true)
  })

  it('takes a pull that throws for one that could not reach the account', async () => {
    const knowledge = createAccountKnowledge(() =>
      Promise.reject(new Error('IndexedDB')),
    )
    expect(await knowledge.pull('ann')).toBe('offline')
    expect(knowledge.isKnown('ann')).toBe(false)
  })

  it('once known stays known through a later failed pull, until it is reset', async () => {
    const { calls, pullOf } = controlledPulls()
    const knowledge = createAccountKnowledge(pullOf)
    const first = knowledge.pull('ann')
    calls[0].answer('done')
    await first
    const later = knowledge.pull('ann')
    calls[1].answer('offline')
    await later
    expect(knowledge.isKnown('ann')).toBe(true)
    knowledge.reset()
    expect(knowledge.isKnown('ann')).toBe(false)
  })

  it('does not count a pull for one account as knowledge of another', async () => {
    const { calls, pullOf } = controlledPulls()
    const knowledge = createAccountKnowledge(pullOf)
    const ann = knowledge.pull('ann')
    const bob = knowledge.ensureKnown('bob')
    expect(calls.map((call) => call.ownerId)).toEqual(['ann', 'bob'])
    calls[0].answer('done')
    calls[1].answer('offline')
    await ann
    expect(await bob).toBe(false)
    expect(knowledge.isKnown('bob')).toBe(false)
  })
})
