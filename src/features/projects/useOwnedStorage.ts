import { useSignedInState } from '#/features/account/useSignedInUser'
import { ownedBrowserRepository } from './browserStorage'
import { ownedStorageOf } from './ownedStorage'
import type { OwnedStorage } from './ownedStorage'

/**
 * The signed-in account's projects in this browser, for every screen that lists, opens or
 * creates projects; 'signed-out' when nobody is signed in. Browser only.
 */
export function useOwnedStorage(): OwnedStorage {
  return ownedStorageOf(useSignedInState(), ownedBrowserRepository)
}
