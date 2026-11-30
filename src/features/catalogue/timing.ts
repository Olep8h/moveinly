// How fast the panel answers (Phase 3b, B8: under 300 ms from opening to the first rows): two
// Performance API marks and the measure between them, read in the browser's tools or a test.
export const OPEN_MARK = 'catalogue:open'
export const FIRST_CARDS_MARK = 'catalogue:first-cards'
export const OPEN_TO_FIRST_CARDS = 'catalogue:open-to-first-cards'

let isWaiting = false

const performanceOf = (): Performance | null =>
  typeof performance === 'undefined' ? null : performance

/** The panel was asked to open (a button, `K` or the menu). */
export function markCatalogueOpen(): void {
  const timing = performanceOf()
  if (!timing) return
  timing.mark(OPEN_MARK)
  isWaiting = true
}

/** The first rows of the panel were painted: marked once per opening. */
export function markFirstCards(): void {
  const timing = performanceOf()
  if (!timing || !isWaiting) return
  isWaiting = false
  timing.mark(FIRST_CARDS_MARK)
  timing.measure(OPEN_TO_FIRST_CARDS, OPEN_MARK, FIRST_CARDS_MARK)
}

/** Runs `then` once the next frame has been painted (a task after the frame's callbacks). */
export function afterNextPaint(then: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const frame = requestAnimationFrame(() => {
    timer = setTimeout(then, 0)
  })
  return () => {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
  }
}
