// Where the prompt for the real length of a measured line is put on the workspace.
import type { Point } from '#/domain'
import type { CanvasSize } from '../state/editorStore'

export const PROMPT_WIDTH_PX = 224
/** Enough for the label, the input, an error line and the buttons. */
const PROMPT_HEIGHT_PX = 176
/** Distance between the measured line and the prompt, and from the prompt to the workspace edge. */
const GAP_PX = 16
/** Room taken by the side panels on the right (their width plus margins). */
const SIDE_PANELS_PX = 256

/**
 * Where the prompt goes: under the measured line, centred on it; above the line when there is
 * no room below; always inside the workspace and clear of the side panels.
 */
export function promptPosition(
  a: Point,
  b: Point,
  size: CanvasSize | null,
): { left: number; top: number } {
  const centreX = (a.x + b.x) / 2
  const below = Math.max(a.y, b.y) + GAP_PX
  if (!size) return { left: centreX - PROMPT_WIDTH_PX / 2, top: below }

  const maxLeft = Math.max(
    GAP_PX,
    size.width - SIDE_PANELS_PX - PROMPT_WIDTH_PX,
  )
  const left = Math.min(
    maxLeft,
    Math.max(GAP_PX, centreX - PROMPT_WIDTH_PX / 2),
  )
  const fitsBelow = below + PROMPT_HEIGHT_PX <= size.height - GAP_PX
  const above = Math.min(a.y, b.y) - GAP_PX - PROMPT_HEIGHT_PX
  const top = fitsBelow ? below : Math.max(GAP_PX, above)
  return { left, top }
}
