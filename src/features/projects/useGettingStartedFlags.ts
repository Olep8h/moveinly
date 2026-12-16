import { useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { flagsToShow, mergeFlags } from './gettingStarted'
import {
  GETTING_STARTED_QUERY_KEY,
  gettingStartedOf,
} from './gettingStartedRemote'
import { browserLastKnownFlags } from './lastKnownFlags'
import type { GettingStartedFlags } from './gettingStartedRemote'

/**
 * The account's "Getting started" flags: the account's answer, or, while it cannot be read
 * (offline), the last ones this browser heard from it. Read once per page; `dismiss` hides the
 * list here at once, and for the account when the server can be told. Browser only.
 */
export function useGettingStartedFlags(userId: string) {
  const queryClient = useQueryClient()
  const key = GETTING_STARTED_QUERY_KEY(userId)
  const lastKnown = useMemo(() => browserLastKnownFlags(), [])
  const flags = useQuery({
    queryKey: key,
    queryFn: async () => {
      const answer = await gettingStartedOf(userId).get()
      lastKnown.write(userId, answer)
      // A flag turned on in this page while the read was on its way stays on.
      return mergeFlags(queryClient.getQueryData(key), answer)
    },
    // A flag turned on in this page stays on, even when its write failed: nothing reads it again.
    staleTime: Infinity,
    retry: false,
  })
  const known = useMemo(() => lastKnown.read(userId), [lastKnown, userId])
  const shown = flagsToShow(
    flags.data ? { status: 'ok', flags: flags.data } : { status: 'failed' },
    known,
  )

  /** Turned on here at once, and for the account when the server can be told. */
  const turnOn = (flag: { dismissed: true } | { tourSeen: true }) => {
    void (async () => {
      // A read still on its way must not land over the flag.
      await queryClient.cancelQueries({ queryKey: key })
      queryClient.setQueryData<GettingStartedFlags>(key, (before) =>
        mergeFlags(before ?? shown, {
          dismissed: false,
          choseFromCatalogue: false,
          ...flag,
        }),
      )
      try {
        const answer = await gettingStartedOf(userId).turnOn(flag)
        lastKnown.write(userId, answer)
        queryClient.setQueryData<GettingStartedFlags>(key, (before) =>
          mergeFlags(before, answer),
        )
      } catch {
        // Offline: so for this page; it comes back on the next visit, which may tell it.
      }
    })()
  }

  return {
    flags: shown,
    /** Still asking the account (`flags` are the stand-in until then). */
    isPending: flags.isPending,
    dismiss: () => turnOn({ dismissed: true }),
    /** The editor's first-run tour was seen, or skipped: not again, on any device. */
    markTourSeen: () => turnOn({ tourSeen: true }),
  }
}
