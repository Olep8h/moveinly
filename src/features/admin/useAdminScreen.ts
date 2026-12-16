import { useEffect } from 'react'
import { m } from '#/paraglide/messages'
import { useFeedbackFilters } from './useFeedbackFilters'
import { useFeedbackList } from './useFeedbackList'
import { useFunnel } from './useFunnel'
import type { AdminSearch } from './adminSearch'

/**
 * The owner's page: its filters, list and funnel, and what to show. `not-found` when the server
 * says so to either request (whoever is signed in is not the owner); `waiting` until it has
 * answered once, so nothing of the page shows before; then `ready`, and the tab is named.
 */
export function useAdminScreen(search: AdminSearch) {
  const filters = useFeedbackFilters(search)
  const list = useFeedbackList(filters.filter)
  const funnel = useFunnel()
  const view =
    list.isNotOwner || funnel.isNotOwner
      ? 'not-found'
      : list.rows !== undefined ||
          list.error !== null ||
          funnel.funnel !== undefined ||
          funnel.error !== null
        ? 'ready'
        : 'waiting'

  useEffect(() => {
    if (view === 'ready')
      document.title = `${m.admin_title()} · ${m.app_name()}`
  }, [view])

  return { view, filters, list, funnel } as const
}
