import { useNavigate } from '@tanstack/react-router'
import type { AdminSearch } from './adminSearch'

/** Changes the filters in the address (replacing the entry: a filter is not a page to go back to). */
export function useFeedbackFilters(search: AdminSearch) {
  const navigate = useNavigate({ from: '/admin/feedback' })
  return {
    filter: search,
    change: (patch: Partial<AdminSearch>) =>
      void navigate({
        search: (current) => ({ ...current, ...patch }),
        replace: true,
      }),
  }
}
