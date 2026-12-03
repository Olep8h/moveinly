import { useReturnedEvent } from '../useReturnedEvent'

/** Counts a signed-in visit for the funnel (`useReturnedEvent`); shows nothing. */
export function ReturnedEvent() {
  useReturnedEvent()
  return null
}
