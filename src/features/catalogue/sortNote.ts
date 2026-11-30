// One line under the sorts that says what the active order means (review of 2026-11-30): "By
// taste" and "Best fit" are not self-evident, the prices are.
import { m } from '#/paraglide/messages'
import type { SearchSort } from '#/server/catalogue/search'

export function sortNoteText(sort: SearchSort): string | null {
  if (sort === 'taste') return m.catalogue_sort_taste_note()
  if (sort === 'fit') return m.catalogue_sort_fit_note()
  return null
}
