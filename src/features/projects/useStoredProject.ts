import { useQuery } from '@tanstack/react-query'
import { pullBeforeOpening } from './cloud/pushToAccount'
import type { OwnedStorage } from './ownedStorage'

/**
 * A project of the signed-in account in this browser, read once for the editor that is about to
 * open it; null when the account has no such project (another account's is not there for it).
 * Waits while nobody is known to be signed in. Browser only.
 */
export function useStoredProject(projectId: string, storage: OwnedStorage) {
  const ready = storage.state === 'ready' ? storage : null
  return useQuery({
    queryKey: ['project', projectId, ready?.user.id ?? null],
    enabled: ready !== null,
    // The newest version of the account first, so that the editor does not start from a stale copy.
    queryFn: async () => {
      if (!ready) return null
      await pullBeforeOpening()
      return ready.repository.get(projectId)
    },
    // The editor is the owner of the plan while it is open: read once, never from a cache.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  })
}
