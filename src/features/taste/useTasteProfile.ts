import { useQuery, useQueryClient } from '@tanstack/react-query'
import { TasteUnavailableError, tasteOf } from './remote'
import type { TasteAnswers } from '#/domain'
import type { StoredTaste } from '#/server/taste/store'

export const TASTE_QUERY_KEY = (userId: string) => ['taste', userId]

/** The stored taste profile of the signed-in user (null: none yet), and saving a new one. */
export function useTasteProfile(userId: string | null) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: TASTE_QUERY_KEY(userId ?? ''),
    queryFn: () => {
      if (userId === null) throw new TasteUnavailableError('signed-out')
      return tasteOf(userId).get()
    },
    enabled: userId !== null,
    // A session that changed will not change back by asking again.
    retry: (count, error) =>
      error instanceof TasteUnavailableError &&
      error.reason === 'unavailable' &&
      count < 1,
  })

  /** Saves for `ownerId`: the account the quiz was taken for, whoever is signed in now (the server refuses a mismatch). */
  const save = async (
    answers: TasteAnswers,
    ownerId: string,
  ): Promise<StoredTaste> => {
    const taste = await tasteOf(ownerId).save(answers)
    queryClient.setQueryData(TASTE_QUERY_KEY(ownerId), taste)
    return taste
  }

  const error = query.error
  return {
    isPending: userId !== null && query.isPending,
    taste: query.data ?? null,
    error:
      error === null
        ? null
        : error instanceof TasteUnavailableError
          ? error
          : new TasteUnavailableError('unavailable'),
    refetch: query.refetch,
    save,
  }
}
