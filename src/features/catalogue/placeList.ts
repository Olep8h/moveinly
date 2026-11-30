// The first list of a place's search (the products within its limits) grouped by the browser's
// status: fits, snug, unknown, each in the server's order. The browser is stricter than the
// server (door swings, the corner rule): a card it judges `no` leaves the groups and heads the
// "does not fit" list, before the server's own `outside` pages.
import type { FitStatus } from '#/domain'
import type { CatalogueCardView } from './remote'

export type ShownStatus = Exclude<FitStatus, 'no'>

export interface PlaceList {
  /** Only groups with cards, in the order fits, snug, unknown. */
  groups: Array<{ status: ShownStatus; cards: CatalogueCardView[] }>
  /** The first list's cards that do not fit, in the server's order. */
  notFitting: CatalogueCardView[]
}

const ORDER: readonly ShownStatus[] = ['fits', 'snug', 'unknown']

/** `statusOf` is called once per card; pass a memoised one (it runs `fitForPlace`). */
export function placeList(
  pages: CatalogueCardView[][],
  statusOf: (card: CatalogueCardView) => { status: FitStatus },
): PlaceList {
  const byStatus: Record<FitStatus, CatalogueCardView[]> = {
    fits: [],
    snug: [],
    unknown: [],
    no: [],
  }
  for (const page of pages)
    for (const card of page) byStatus[statusOf(card).status].push(card)
  return {
    groups: ORDER.filter((status) => byStatus[status].length > 0).map(
      (status) => ({ status, cards: byStatus[status] }),
    ),
    notFitting: byStatus.no,
  }
}
