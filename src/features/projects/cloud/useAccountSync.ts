import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  SESSION_QUERY_KEY,
  fetchSession,
  retrySession,
} from '#/features/account/session'
import { ownedBrowserRepository } from '../browserStorage'
import { accountSync, pullAccount } from './accountSync'
import type { PullOutcome, SyncStatus } from './sync'

export const SYNC_QUERY_KEY = ['account-sync'] as const

export interface AccountSyncView {
  /** How the last sync went. */
  outcome: PullOutcome
  /** Where each of the account's projects in this browser stands with it. */
  statuses: Record<string, SyncStatus>
}

/**
 * Keeps the projects of this browser and of the signed-in account in step while a page is open:
 * on arrival, when the window gets the focus back, and when the network returns.
 * `onSynced` runs after every sync, so that lists can be read again. Null fields while signed out.
 */
export function useAccountSync(onSynced: () => void) {
  const queryClient = useQueryClient()
  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSession,
    retry: retrySession,
    staleTime: 60_000,
  })
  const user = session.data ?? null
  const sync = user ? accountSync(user.id) : null

  const view = useQuery({
    queryKey: [...SYNC_QUERY_KEY, user?.id ?? null],
    enabled: sync !== null,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    queryFn: async (): Promise<AccountSyncView> => {
      if (!sync || !user) return { outcome: 'done', statuses: {} }
      // A fresh pull, also when one runs (it goes after it); a screen waiting for the account's
      // projects shares its take-in.
      const outcome = await pullAccount(user.id)
      // Not reached: perhaps nobody, or somebody else, is signed in by now. Ask again who is.
      if (outcome === 'offline')
        void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY })
      const statuses: Record<string, SyncStatus> = {}
      for (const project of await ownedBrowserRepository(user.id).list())
        statuses[project.id] = await sync.statusOf(project.id)
      return { outcome, statuses }
    },
  })

  const syncedAt = view.dataUpdatedAt
  useEffect(() => {
    if (syncedAt > 0) onSynced()
    // Only when a sync has finished: `onSynced` itself may change every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncedAt])

  return {
    user,
    sync,
    view: view.data ?? null,
    isSyncing: view.isFetching,
    syncNow: () => queryClient.invalidateQueries({ queryKey: SYNC_QUERY_KEY }),
  }
}
