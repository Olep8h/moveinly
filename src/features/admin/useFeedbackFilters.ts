import { useNavigate } from '@tanstack/react-router'
import { filterOf, searchPatchOf } from './adminSearch'
import type { AdminFilter, AdminSearch } from './adminSearch'

/** Changes the filters in the address (replacing the entry: a filter is not a page to go back to). */
export function useFeedbackFilters(search: AdminSearch) {
  const navigate = useNavigate({ from: '/admin/feedback' })
  return {
    filter: filterOf(search),
    change: (patch: Partial<AdminFilter>) =>
      void navigate({
        search: (current) => ({ ...current, ...searchPatchOf(patch) }),
        replace: true,
      }),
  }
}
