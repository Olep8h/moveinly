// The panel's list as one flat run of lines (group headings, product rows, the "does not fit"
// switch), for the virtual list: it renders lines, not nested groups.
import type { FitStatus } from '#/domain'
import type { PlaceList } from './placeList'
import type { CatalogueCardView } from './remote'

export type FinderEntry =
  | { type: 'heading'; status: FitStatus; count: number }
  | { type: 'row'; card: CatalogueCardView; status: FitStatus; index: number }
  | { type: 'toggle' }

/** Above this many rows the panel's list is virtual. */
export const VIRTUAL_FROM = 60

/** The lines in order; `index` counts the rows from the top (the first few load their photo at once). */
export function finderEntries(
  list: PlaceList,
  notFitting: CatalogueCardView[],
  showNotFitting: boolean,
): FinderEntry[] {
  const entries: FinderEntry[] = []
  let index = 0
  const group = (status: FitStatus, cards: CatalogueCardView[]) => {
    entries.push({ type: 'heading', status, count: cards.length })
    for (const card of cards)
      entries.push({ type: 'row', card, status, index: index++ })
  }
  for (const { status, cards } of list.groups) group(status, cards)
  entries.push({ type: 'toggle' })
  if (showNotFitting && notFitting.length > 0) group('no', notFitting)
  return entries
}

/** How many product rows the list has. */
export const rowCount = (entries: FinderEntry[]): number =>
  entries.filter((entry) => entry.type === 'row').length
