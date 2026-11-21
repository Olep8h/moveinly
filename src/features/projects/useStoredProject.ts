import { useQuery } from '@tanstack/react-query'
import { browserStorage } from './browserStorage'
import { pullBeforeOpening } from './cloud/pushToAccount'

/** A project of this browser, read once for the editor that is about to open it. Browser only. */
export function useStoredProject(projectId: string) {
  const { repository } = browserStorage()
  return useQuery({
    queryKey: ['project', projectId],
    // Signed in: the newest version of the account first, so that the editor does not start from a stale copy.
    queryFn: async () => {
      await pullBeforeOpening()
      return repository.get(projectId)
    },
    // The editor is the owner of the plan while it is open: read once, never from a cache.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  })
}
