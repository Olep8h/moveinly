export interface TourSlice {
  /** The step of the first-run tour that is shown, from 0; null while it is closed. */
  tourStep: number | null
  setTourStep: (step: number | null) => void
}
