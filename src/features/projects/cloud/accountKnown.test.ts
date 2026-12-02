import { describe, expect, it } from 'vitest'
import { createAccountKnowledge } from './accountKnown'
import type { PullOutcome } from './sync'

/** Pulls, bring-ins and waits that answer when the test says so. */
function controlled() {
  const pulls: Array<{
    ownerId: string
    takenIn: (isComplete: boolean) => void
    finish: (outcome: PullOutcome) => void
    fail: () => void
  }> = []
  const bringIns: Array<{ ownerId: string; answer: (ok: boolean) => void }> = []
  const waits: Array<() => void> = []
  const knowledge = createAccountKnowledge({
    pullOf: (ownerId, onTakenIn) =>
      new Promise<PullOutcome>((resolve, reject) => {
        pulls.push({
          ownerId,
          takenIn: onTakenIn,
          finish: resolve,
          fail: () => reject(new Error('IndexedDB')),
        })
      }),
    bringInOf: (ownerId) =>
      new Promise<boolean>((resolve) => {
        bringIns.push({ ownerId, answer: resolve })
      }),
    wait: () =>
      new Promise<void>((resolve) => {
        waits.push(resolve)
      }),
  })
  return { knowledge, pulls, bringIns, waits }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('createAccountKnowledge', () => {
  it("knows the account's projects once a pull has taken them in, before its push ends", async () => {
    const { knowledge, pulls, bringIns } = controlled()
    const pull = knowledge.pull('ann')
    const known = knowledge.takeIn('ann')
    expect(bringIns).toHaveLength(0)
    pulls[0].takenIn(true)
    expect(await known).toBe(true)
    // The push may still be on its way (another tab's lock, a slow server).
    pulls[0].finish('done')
    expect(await pull).toBe('done')
  })

  it('takes the projects in again each time it is asked, also after they were known', async () => {
    const { knowledge, bringIns } = controlled()
    const first = knowledge.takeIn('ann')
    bringIns[0].answer(true)
    expect(await first).toBe(true)
    // Another tab may have taken them out of this browser since.
    const second = knowledge.takeIn('ann')
    expect(bringIns).toHaveLength(2)
    bringIns[1].answer(true)
    expect(await second).toBe(true)
  })

  it('shares a take-in on its way', async () => {
    const { knowledge, bringIns } = controlled()
    const first = knowledge.takeIn('ann')
    const second = knowledge.takeIn('ann')
    expect(bringIns).toHaveLength(1)
    bringIns[0].answer(true)
    expect(await first).toBe(true)
    expect(await second).toBe(true)
  })

  it('never shares a pull: a sync asked while one runs gets a fresh one', () => {
    const { knowledge, pulls } = controlled()
    void knowledge.pull('ann')
    void knowledge.pull('ann')
    expect(pulls).toHaveLength(2)
  })

  it('gives up after the cap: the account error, not a wait for ever', async () => {
    const { knowledge, waits } = controlled()
    const known = knowledge.takeIn('ann')
    await tick()
    waits[0]()
    expect(await known).toBe(false)
  })

  it('is not known when the take-in was incomplete, failed, or the pull failed before it', async () => {
    const { knowledge, pulls, bringIns } = controlled()
    const incomplete = knowledge.takeIn('ann')
    bringIns[0].answer(false)
    expect(await incomplete).toBe(false)

    void knowledge.pull('ann').catch(() => {})
    const failed = knowledge.takeIn('ann')
    pulls[0].fail()
    expect(await failed).toBe(false)
  })

  it('is not known when someone signed out meanwhile', async () => {
    const { knowledge, bringIns } = controlled()
    const known = knowledge.takeIn('ann')
    knowledge.reset()
    bringIns[0].answer(true)
    expect(await known).toBe(false)
  })

  it("does not take one account's take-in for another's", async () => {
    const { knowledge, pulls, bringIns } = controlled()
    void knowledge.pull('ann')
    const bob = knowledge.takeIn('bob')
    expect(bringIns.map((call) => call.ownerId)).toEqual(['bob'])
    pulls[0].takenIn(true)
    bringIns[0].answer(false)
    expect(await bob).toBe(false)
  })
})
