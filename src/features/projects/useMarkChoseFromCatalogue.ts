import { useQueryClient } from '@tanstack/react-query'
import { useSignedInUser } from '#/features/account/useSignedInUser'
import {
  GETTING_STARTED_QUERY_KEY,
  gettingStartedOf,
} from './gettingStartedRemote'
import { browserLastKnownFlags } from './lastKnownFlags'
import type { GettingStartedFlags } from './gettingStartedRemote'

/**
 * Ticks "Choose one from the catalogue" of the signed-in account: called by the panel's "Choose"
 * and by `/catalog`'s "Put on a plan". A product does not say where it came from, so the account
 * keeps the flag. Fire-and-forget: a failed write leaves the tick on for this page, and nothing
 * else waits for it. Browser only.
 */
export function useMarkChoseFromCatalogue() {
  const queryClient = useQueryClient()
  const user = useSignedInUser()
  return () => {
    if (user === null) return
    const key = GETTING_STARTED_QUERY_KEY(user.id)
    const before = queryClient.getQueryData<GettingStartedFlags>(key)
    if (before?.choseFromCatalogue) return
    // Ticked at once where the list is already known; never made up where it is not.
    if (before)
      queryClient.setQueryData<GettingStartedFlags>(key, {
        ...before,
        choseFromCatalogue: true,
      })
    gettingStartedOf(user.id)
      .turnOn({ choseFromCatalogue: true })
      .then(
        (flags) => {
          browserLastKnownFlags().write(user.id, flags)
          queryClient.setQueryData(key, flags)
        },
        () => {
          // Not told now: the tick stays for this page, and the next visit asks again.
        },
      )
  }
}
