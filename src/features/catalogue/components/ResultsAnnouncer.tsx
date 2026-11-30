import { m } from '#/paraglide/messages'
import { useResultsAnnouncement } from '../useResultsAnnouncement'
import type { PlaceList } from '../placeList'

/**
 * Tells a screen reader what the list holds: how many products, and how many of each status.
 * It speaks when the search brings something new (`searchMark`), not when the statuses move
 * with the plan.
 */
export function ResultsAnnouncer(props: {
  list: PlaceList | null
  /** The search on screen (`searchMark`); null when no list is on show. */
  mark: string | null
}) {
  const count = (status: string) =>
    props.list?.groups.find((group) => group.status === status)?.cards.length ??
    0
  const fits = count('fits')
  const snug = count('snug')
  const unknown = count('unknown')
  const text = useResultsAnnouncement(
    props.list === null ? null : props.mark,
    m.catalogue_results({ count: fits + snug + unknown, fits, snug, unknown }),
  )
  return (
    <p role="status" className="sr-only">
      {text}
    </p>
  )
}
