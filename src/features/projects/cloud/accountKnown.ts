// Whether the signed-in account's projects are known on this page: a pull of this page load has
// brought them all into the browser database. Until then an empty list there means nothing.
import type { PullOutcome } from './sync'

export interface AccountKnowledge {
  /** Pulls the account's projects, sharing a pull of the same account that is on its way. */
  pull: (ownerId: string) => Promise<PullOutcome>
  /** True once a pull of this page load brought every project of the account in. */
  isKnown: (ownerId: string) => boolean
  /** Resolves to true once the account's projects are known (pulling when they are not), false when the account could not be asked. */
  ensureKnown: (ownerId: string) => Promise<boolean>
  /** Forgets everything: someone signed in or out. */
  reset: () => void
}

/** One per page: `pullOf` is the sync engine's pull for an account. */
export function createAccountKnowledge(
  pullOf: (ownerId: string) => Promise<PullOutcome>,
): AccountKnowledge {
  let knownOwner: string | null = null
  let inFlight: { ownerId: string; pull: Promise<PullOutcome> } | null = null

  const pull = (ownerId: string): Promise<PullOutcome> => {
    if (inFlight?.ownerId === ownerId) return inFlight.pull
    const started = pullOf(ownerId)
      .catch((): PullOutcome => 'offline')
      .then((outcome) => {
        // A reset meanwhile (a sign-out) wins over the answer.
        if (outcome !== 'offline' && inFlight?.pull === started)
          knownOwner = ownerId
        return outcome
      })
      .finally(() => {
        if (inFlight?.pull === started) inFlight = null
      })
    inFlight = { ownerId, pull: started }
    return started
  }

  return {
    pull,
    isKnown: (ownerId) => knownOwner === ownerId,
    ensureKnown: async (ownerId) =>
      knownOwner === ownerId || (await pull(ownerId)) !== 'offline',
    reset: () => {
      knownOwner = null
      inFlight = null
    },
  }
}
