import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { AdminNotFoundError } from './remote'
import { decideAiRequest, fetchAiRequests } from './aiRequestsRemote'
import type { AiRequestFilter } from '#/server/aiAccess/limits'
import type { AdminAiRequest, AiDecisionInput } from './aiRequestsRemote'

const LIST_KEY = ['admin', 'ai-requests'] as const

/**
 * The owner's access requests for the filter, with the month's spend, and a decision on one
 * account. After a decision, taken or refused, the list is asked again: the server's word is
 * what shows.
 */
export function useAiRequests(filter: AiRequestFilter) {
  const queryClient = useQueryClient()
  const list = useQuery({
    queryKey: [...LIST_KEY, filter],
    queryFn: ({ signal }) => fetchAiRequests(filter, signal),
    // Another filter keeps the page (and its spend) while its rows come; the rows show as loading.
    placeholderData: keepPreviousData,
    // Asks again once when the server could not answer; never when it said "not found".
    retry: (count, error) =>
      !(error instanceof AdminNotFoundError) && count < 1,
  })
  const decide = useMutation({
    mutationFn: decideAiRequest,
    onSettled: () => queryClient.invalidateQueries({ queryKey: LIST_KEY }),
  })
  const last = decide.variables
  const emailOf = (ownerId: string | undefined) =>
    list.data?.rows.find((row: AdminAiRequest) => row.ownerId === ownerId)
      ?.email ?? null

  return {
    page: list.data,
    /** The rows of this filter; undefined while they come. */
    rows: list.isPlaceholderData ? undefined : list.data?.rows,
    error: list.error,
    isNotOwner: list.error instanceof AdminNotFoundError,
    refetch: () => void list.refetch(),
    decide: (input: AiDecisionInput) => decide.mutate(input),
    /** The account a decision is being sent for. */
    busyOwnerId: decide.isPending ? (last?.ownerId ?? null) : null,
    /** The address of the account just decided on, for the status line. */
    savedEmail: decide.isSuccess ? emailOf(last?.ownerId) : null,
    failed: decide.isError,
  }
}
