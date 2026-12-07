import { useQuery } from '@tanstack/react-query'
import { browserStorage } from '#/features/projects/browserStorage'
import { isFeatureOn, waitingDraftOf } from './entryView'
import { keptPicturesOf } from './keptPictures'
import { PLAN_DRAFTS_QUERY_KEY, planDraftsOf } from './remote'

/**
 * Whether "Plan from a picture" is offered at all (the server's switch; a request that fails
 * hides it), and a reading this browser can show the person (finished, or still running).
 * Browser only.
 */
export function usePlanDrafts(ownerId: string) {
  const list = useQuery({
    queryKey: PLAN_DRAFTS_QUERY_KEY(ownerId),
    queryFn: () => planDraftsOf(ownerId).list(),
    retry: false,
    staleTime: 30_000,
  })
  const kept = useQuery({
    queryKey: [...PLAN_DRAFTS_QUERY_KEY(ownerId), 'kept'],
    queryFn: async () => {
      const pictures = keptPicturesOf(browserStorage().database, ownerId)
      // Pictures past their 30 days go now, whoever looks.
      await pictures.sweep().catch(() => 0)
      return pictures.ids()
    },
    enabled: list.data?.enabled === true,
    retry: false,
  })
  return {
    /** Undefined while it is not known: nothing of the feature shows meanwhile. */
    isOn: list.isPending ? undefined : isFeatureOn(list.data),
    waiting: waitingDraftOf(list.data, kept.data ?? new Set()),
  }
}
