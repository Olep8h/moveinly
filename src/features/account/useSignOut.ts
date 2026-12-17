import { useState } from 'react'
import { ownedBrowserRepository } from '#/features/projects/browserStorage'
import { accountSync } from '#/features/projects/cloud/accountSync'
import { forgetKeptPictures } from '#/features/planFromPicture/forgetKeptPictures'
import { sendLastEvents } from '#/features/events/track'
import { forgetAccount } from './rememberedAccount'
import { signOut } from './session'
import { finishSignOut, startSignOut, unsentListOf } from './signOutFlow'
import type { StoredProject } from '#/features/projects/repository'
import type { SessionUser } from './session'
import type { SignOutResult, SignOutWork, UnsentList } from './signOutFlow'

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
  /**
   * The projects the account does not have yet, while the person is asked about them: those that
   * can be read back by name, the rest counted (never an empty list for a question that stands).
   */
  const [unsent, setUnsent] = useState<UnsentList<StoredProject> | null>(null)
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
    removePictures: () => forgetKeptPictures(user.id),
    signOut: async () => {
      await sendLastEvents()
      return (await signOut()) === null
    },
  })

  const run = async (step: (work: SignOutWork) => Promise<SignOutResult>) => {
    if (isBusy) return
    setIsBusy(true)
    setFailed(false)
    try {
      const result = await step(work())
      if (result.kind === 'ask') {
        const repository = ownedBrowserRepository(user.id)
        setUnsent(await unsentListOf(result.unsent, (id) => repository.get(id)))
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
