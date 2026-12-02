import type { QueryClient } from '@tanstack/react-query'
import type { StoredTaste } from '#/server/taste/store'

/** The page's copy of an account's stored taste profile (`useTasteProfile`). */
export const TASTE_QUERY_KEY = (userId: string) => ['taste', userId]

/**
 * Shows a profile just saved to the account. A read of the profile still under way is called off
 * first: it may have reached the server before the save ("none yet") and would otherwise replace
 * the saved profile when it answers last (the style page reads it while a kept result is saved).
 */
export async function showSavedTaste(
  queryClient: QueryClient,
  userId: string,
  taste: StoredTaste,
): Promise<void> {
  await queryClient.cancelQueries({ queryKey: TASTE_QUERY_KEY(userId) })
  queryClient.setQueryData(TASTE_QUERY_KEY(userId), taste)
}
