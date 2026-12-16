import { useFirstTour } from '../useFirstTour'

/** Shows nothing itself: it opens the editor's tour for an account that has not seen it. */
export function FirstTour(props: { ownerId: string }) {
  useFirstTour(props.ownerId)
  return null
}
