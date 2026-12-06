import { useEffect } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { m } from '#/paraglide/messages'
import { aiFilterOf, aiSearchOf } from './aiRequestsSearch'
import { useAiRequests } from './useAiRequests'
import type { AiRequestFilter } from '#/server/aiAccess/limits'
import type { AiRequestsSearch } from './aiRequestsSearch'

/**
 * The owner's access-request page: the filter in the address, the list, and what to show:
 * `not-found` when the server says so, `waiting` until it has answered once, then `ready`, and
 * the tab is named.
 */
export function useAiRequestsScreen(search: AiRequestsSearch) {
  const navigate = useNavigate({ from: '/admin/ai-requests' })
  const filter = aiFilterOf(search)
  const requests = useAiRequests(filter)
  const view = requests.isNotOwner
    ? 'not-found'
    : requests.page !== undefined || requests.error !== null
      ? 'ready'
      : 'waiting'

  useEffect(() => {
    if (view === 'ready')
      document.title = `${m.admin_ai_title()} · ${m.app_name()}`
  }, [view])

  return {
    view,
    filter,
    // Replacing the entry: a filter is not a page to go back to.
    changeFilter: (next: AiRequestFilter) =>
      void navigate({ search: aiSearchOf(next), replace: true }),
    requests,
  } as const
}
