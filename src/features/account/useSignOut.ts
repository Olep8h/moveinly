import { useState } from 'react'
import { ownedBrowserRepository } from '#/features/projects/browserStorage'
import { accountSync } from '#/features/projects/cloud/accountSync'
import { forgetAccount } from './rememberedAccount'
import { signOut } from './session'
import { finishSignOut, startSignOut } from './signOutFlow'
import type { StoredProject } from '#/features/projects/repository'
import type { SessionUser } from './session'
import type { SignOutResult, SignOutWork } from './signOutFlow'

/** `localStorage`, or null where it is blocked. */
function localStorageOrNull(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * Signing out (see `signOutFlow`): the account's projects leave this browser with it, and what
 * the account does not have yet is named before anything happens to it. `onSignedOut` runs once
 * the person is signed out (it asks again who is signed in). Browser only.
 */
export function useSignOut(
  user: SessionUser,
  onSignedOut: () => Promise<unknown>,
) {
  const [isBusy, setIsBusy] = useState(false)
  /** The projects the account does not have yet, while the person is asked about them. */
  const [unsent, setUnsent] = useState<StoredProject[] | null>(null)
  /** When they were named: how long ago each changed is told from it. */
  const [askedAt, setAskedAt] = useState(0)
  /** The last sign-out request did not go through: still signed in. */
  const [failed, setFailed] = useState(false)

  const work = (): SignOutWork => ({
    sync: accountSync(user.id),
    forgetAccount: () => {
      const storage = localStorageOrNull()
      if (storage) forgetAccount(storage)
    },
    signOut: async () => (await signOut()) === null,
  })

  const run = async (step: (work: SignOutWork) => Promise<SignOutResult>) => {
    if (isBusy) return
    setIsBusy(true)
    setFailed(false)
    try {
      const result = await step(work())
      if (result.kind === 'ask') {
        const repository = ownedBrowserRepository(user.id)
        const projects = await Promise.all(
          result.unsent.map((id) => repository.get(id)),
        )
        setUnsent(projects.filter((project) => project !== null))
        setAskedAt(Date.now())
        return
      }
      setUnsent(null)
      if (result.kind === 'failed') setFailed(true)
      else await onSignedOut()
    } catch {
      // Nothing was signed out, and nothing was removed.
      setFailed(true)
    } finally {
      setIsBusy(false)
    }
  }

  return {
    isBusy,
    unsent,
    askedAt,
    failed,
    start: () => run(startSignOut),
    tryAgain: () => run(startSignOut),
    /** What the account does not have stays here, still the account's and hidden. */
    signOutKeepingThem: () =>
      run(async (steps) => ({ kind: await finishSignOut(steps) })),
    stay: () => setUnsent(null),
  }
}
