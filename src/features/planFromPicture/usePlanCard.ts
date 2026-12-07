import { useQuery } from '@tanstack/react-query'
import { useAiAccess } from '#/features/aiAccess/useAiAccess'
import {
  AI_ACCESS_QUERY_KEY,
  AiAccessError,
  aiAccessOf,
} from '#/features/aiAccess/remote'
import { planCardOf } from './entryView'

/**
 * The plan card of the entry by the account's access (the account page's query, shared), and
 * asking for access from the card (S1's form). Browser only.
 */
export function usePlanCard(ownerId: string) {
  const ask = useAiAccess(ownerId)
  const access = useQuery({
    queryKey: AI_ACCESS_QUERY_KEY(ownerId),
    queryFn: () => aiAccessOf(ownerId).get(),
    retry: (count, error) =>
      !(error instanceof AiAccessError && error.status === 401) && count < 1,
  })
  const failedWith =
    access.isError && access.data === undefined
      ? access.error instanceof AiAccessError
        ? access.error.status
        : 0
      : null
  return {
    view: planCardOf(access.data, failedWith),
    retry: () => void access.refetch(),
    ask,
  }
}
