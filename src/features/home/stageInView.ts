// The home page's stage after a step is picked from the list (mobile audit, finding 4; owner's
// answer 7, 2026-12-12): on one column the stage stands over the list of steps (owner, 2026-12-16;
// under it before), so a tap on a step may change a picture off the screen. Pure: the boxes are the
// browser's.

/** A box's edges on the screen, in CSS pixels (as `getBoundingClientRect` gives them). */
export interface VerticalBox {
  top: number
  bottom: number
}

/**
 * Whether the stage must be brought into sight: only when it stands over or under the list of
 * steps (one column), and some of it is off the screen. Beside the steps (a wide screen) it never
 * moves.
 */
export function stageNeedsScroll(
  stage: VerticalBox,
  list: VerticalBox,
  viewportHeight: number,
): boolean {
  const isBeside = stage.top < list.bottom && stage.bottom > list.top
  if (isBeside) return false
  return stage.top < 0 || stage.bottom > viewportHeight
}
