import { useQueryClient } from '@tanstack/react-query'
import { useSignedInUser } from '#/features/account/useSignedInUser'
import { track } from '#/features/events/track'
import { mergeFlags } from './gettingStarted'
import {
  GETTING_STARTED_QUERY_KEY,
  gettingStartedOf,
} from './gettingStartedRemote'
import { browserLastKnownFlags } from './lastKnownFlags'
import type { GettingStartedFlags } from './gettingStartedRemote'

/**
 * Ticks "Choose one from the catalogue" of the signed-in account, and counts the funnel's step:
 * called by the panel's "Choose", by `/catalog`'s "Put on a plan" and by a room budget's "Apply all". A product does not say where it came from, so the account
 * keeps the flag. Fire-and-forget: a failed write leaves the tick on for this page, and nothing
 * else waits for it. Browser only.
 */
export function useMarkChoseFromCatalogue() {
  const queryClient = useQueryClient()
  const user = useSignedInUser()
  return () => {
    if (user === null) return
    track('product_chosen_from_catalogue')
    const key = GETTING_STARTED_QUERY_KEY(user.id)
    const before = queryClient.getQueryData<GettingStartedFlags>(key)
    if (before?.choseFromCatalogue) return
    // Ticked at once where the list is already known (after any read on its way, which would land
    // over it); never made up where it is not.
    if (before)
      void queryClient.cancelQueries({ queryKey: key }).then(() =>
        queryClient.setQueryData<GettingStartedFlags>(
          key,
          (current) =>
            current &&
            mergeFlags(current, {
              dismissed: false,
              choseFromCatalogue: true,
            }),
        ),
      )
    gettingStartedOf(user.id)
      .turnOn({ choseFromCatalogue: true })
      .then(
        (flags) => {
          browserLastKnownFlags().write(user.id, flags)
          // The answer may be older than a flag turned on here since: it never turns one off.
          queryClient.setQueryData<GettingStartedFlags>(key, (current) =>
            mergeFlags(current, flags),
          )
        },
        () => {
          // Not told now: the tick stays for this page, and the next visit asks again.
        },
      )
  }
}
