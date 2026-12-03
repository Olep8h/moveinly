import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { AdminNotFoundError, fetchFeedback, markFeedbackDone } from './remote'
import { markedDone } from './feedbackView'
import type { AdminSearch } from './adminSearch'
import type { FeedbackPage } from './remote'

const LIST_KEY = ['admin', 'feedback'] as const
const keyOf = (filter: AdminSearch) => [...LIST_KEY, filter] as const

/** Asks again once when the server could not answer; never when it said "not found". */
const retryUnlessNotFound = (count: number, error: Error) =>
  !(error instanceof AdminNotFoundError) && count < 1

/**
 * The owner's messages for the filter, the countries to filter by (from the same list without the
 * country filter), and "Mark done": shown at once, taken back with an alert when the server refuses.
 */
export function useFeedbackList(filter: AdminSearch) {
  const queryClient = useQueryClient()
  const list = useQuery({
    queryKey: keyOf(filter),
    queryFn: ({ signal }) => fetchFeedback(filter, signal),
    retry: retryUnlessNotFound,
  })
  // The countries come from the rows the other filters leave: with a country chosen, the others stay on offer.
  const withoutCountry = { ...filter, country: undefined }
  const forCountries = useQuery({
    queryKey: keyOf(withoutCountry),
    queryFn: ({ signal }) => fetchFeedback(withoutCountry, signal),
    retry: retryUnlessNotFound,
    enabled: filter.country !== undefined,
  })

  /** The message whose "Mark done" the server refused last, until another is marked. */
  const [failedId, setFailedId] = useState<string | null>(null)
  const done = useMutation({
    mutationFn: markFeedbackDone,
    onMutate: async (id: string) => {
      setFailedId(null)
      await queryClient.cancelQueries({ queryKey: LIST_KEY })
      const before = queryClient.getQueriesData<FeedbackPage>({
        queryKey: LIST_KEY,
      })
      const now = new Date()
      queryClient.setQueriesData<FeedbackPage>(
        { queryKey: LIST_KEY },
        (page) =>
          page === undefined
            ? page
            : { ...page, rows: markedDone(page.rows, id, now) },
      )
      return { before }
    },
    onError: (_error, id, saved) => {
      for (const [key, rows] of saved?.before ?? [])
        queryClient.setQueryData(key, rows)
      setFailedId(id)
    },
  })

  return {
    rows: list.data?.rows,
    /** The server's list stopped at its limit (null while it is not known). */
    limit: list.data?.isFull ? list.data.limit : null,
    error: list.error,
    isNotOwner:
      list.error instanceof AdminNotFoundError ||
      forCountries.error instanceof AdminNotFoundError,
    refetch: () => void list.refetch(),
    /** The rows countries are counted from. */
    countryRows: (filter.country === undefined ? list.data : forCountries.data)
      ?.rows,
    markDone: (id: string) => done.mutate(id),
    /** Marked done just now, by this page (the status line says so). */
    lastDoneId: done.isSuccess ? done.variables : null,
    failedId,
  }
}
