// Whether the signed-in account's projects are in this browser now: a screen that would say "no
// projects" (or make a first one) takes them in first. The browser database is shared by tabs
// (another one may have signed out and in since), so "known" is never remembered: each such
// question takes them in again, sharing a take-in that is on its way.
import type { PullOutcome } from './sync'

/** How long a screen waits for the account's projects before it says they could not be fetched. */
export const TAKE_IN_CAP_MS = 15_000

export interface AccountKnowledge {
  /** A whole sync (take in, then send): never shared, so one asked while another runs is a fresh one after it. */
  pull: (ownerId: string) => Promise<PullOutcome>
  /**
   * Takes the account's projects into this browser (or waits for a pull's take-in on its way):
   * true once every one of them is here; false when the account could not be asked, a project
   * could not be read, the wait passed the cap, or someone signed out meanwhile.
   */
  takeIn: (ownerId: string) => Promise<boolean>
  /** Someone signed in or out: whatever is on its way no longer counts. */
  reset: () => void
}

export function createAccountKnowledge(steps: {
  /** The engine's pull; `onTakenIn` is told before the pull starts sending. */
  pullOf: (
    ownerId: string,
    onTakenIn: (isComplete: boolean) => void,
  ) => Promise<PullOutcome>
  /** The engine's take-in alone. */
  bringInOf: (ownerId: string) => Promise<boolean>
  wait: (ms: number) => Promise<void>
}): AccountKnowledge {
  let generation = 0
  /** A take-in on its way, whose answer a screen may share. */
  let pending: {
    ownerId: string
    generation: number
    done: Promise<boolean>
  } | null = null

  const share = (ownerId: string, done: Promise<boolean>) => {
    const entry = { ownerId, generation, done }
    pending = entry
    void done.finally(() => {
      if (pending === entry) pending = null
    })
  }

  return {
    pull: (ownerId) => {
      let settle: (isComplete: boolean) => void = () => {}
      const takenIn = new Promise<boolean>((resolve) => {
        settle = resolve
      })
      if (pending?.ownerId !== ownerId || pending.generation !== generation)
        share(ownerId, takenIn)
      const outcome = steps.pullOf(ownerId, settle)
      // A pull that failed before its take-in was told took nothing in.
      outcome.then(
        () => settle(false),
        () => settle(false),
      )
      return outcome
    },

    takeIn: async (ownerId) => {
      const asked = generation
      let done: Promise<boolean>
      if (pending?.ownerId === ownerId && pending.generation === asked)
        done = pending.done
      else {
        done = steps.bringInOf(ownerId).catch(() => false)
        share(ownerId, done)
      }
      const isIn = await Promise.race([
        done,
        steps.wait(TAKE_IN_CAP_MS).then(() => false),
      ])
      return isIn && generation === asked
    },

    reset: () => {
      generation += 1
      pending = null
    },
  }
}
