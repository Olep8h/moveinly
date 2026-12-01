// "More" in the item card holds the fields most items never need. Folded, its title line still
// says which of them is not as usual, so a raised or round item does not look like any other.
import type { Item } from '#/domain'

export type MoreNote =
  | { kind: 'shape'; shape: 'ellipse' }
  | { kind: 'elevation'; mm: number }
  | { kind: 'clearance'; mm: number }
  | { kind: 'ignore-overlap' }

/** The fields under "More" that differ from an ordinary item's, in the order they stand. */
export function moreSummary(
  item: Pick<Item, 'elevation' | 'clearanceUnder' | 'ignoreOverlap'> & {
    shape: Pick<Item['shape'], 'kind'>
  },
): ReadonlyArray<MoreNote> {
  const notes: Array<MoreNote> = []
  // A corner piece or a U shows its cut by the sizes; only "round" is told here.
  if (item.shape.kind === 'ellipse')
    notes.push({ kind: 'shape', shape: 'ellipse' })
  if (item.elevation > 0) notes.push({ kind: 'elevation', mm: item.elevation })
  if ((item.clearanceUnder ?? 0) > 0)
    notes.push({ kind: 'clearance', mm: item.clearanceUnder ?? 0 })
  if (item.ignoreOverlap === true) notes.push({ kind: 'ignore-overlap' })
  return notes
}
