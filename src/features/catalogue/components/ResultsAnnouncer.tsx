import { m } from '#/paraglide/messages'
import type { PlaceList } from '../placeList'

/** Tells a screen reader what the list holds now: how many products, and how many of each status. */
export function ResultsAnnouncer(props: { list: PlaceList | null }) {
  const count = (status: string) =>
    props.list?.groups.find((group) => group.status === status)?.cards.length ??
    0
  const fits = count('fits')
  const snug = count('snug')
  const unknown = count('unknown')
  return (
    <p role="status" className="sr-only">
      {props.list === null
        ? ''
        : m.catalogue_results({
            count: fits + snug + unknown,
            fits,
            snug,
            unknown,
          })}
    </p>
  )
}
