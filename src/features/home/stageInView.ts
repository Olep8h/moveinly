// The home page's stage after a step is picked from the list (mobile audit, finding 4; owner's
// answer 7, 2026-12-12): on a narrow screen the stage stands under the steps and their buttons, so
// a tap on a step changed a picture a screen below. Pure: the boxes are the browser's.

/** A box's edges on the screen, in CSS pixels (as `getBoundingClientRect` gives them). */
export interface VerticalBox {
  top: number
  bottom: number
}

/**
 * Whether the stage must be brought into sight: only when it stands under the list of steps (one
 * column), and some of it is off the screen. Beside the steps (a wide screen) it never moves.
 */
export function stageNeedsScroll(
  stage: VerticalBox,
  list: Pick<VerticalBox, 'bottom'>,
  viewportHeight: number,
): boolean {
  const isUnder = stage.top >= list.bottom
  if (!isUnder) return false
  return stage.top < 0 || stage.bottom > viewportHeight
}
