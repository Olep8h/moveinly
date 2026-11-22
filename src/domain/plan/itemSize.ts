// The size of a furniture item: what it may be, and what else changes with it.
import type { Item } from './schema'

/** Range for the width, depth and height of a furniture item, in millimetres. */
export const MIN_ITEM_SIZE = 10
export const MAX_ITEM_SIZE = 10_000

/**
 * An item after a change of size. The cut of an L-shaped item keeps its share of the item,
 * so a corner sofa made narrower stays a corner sofa, and the cut always fits. The share is taken
 * from `before`: during a drag that is the item the drag began with, so going there and back
 * gives the same cut again. Cuts come out in whole centimetres.
 */
export function withFittingCut(before: Item, after: Item): Item {
  const { shape } = before
  const scaled = (cut: number, from: number, to: number) =>
    to === from
      ? cut
      : Math.min(to - 1, Math.max(1, Math.round((cut * to) / from / 10) * 10))
  // What is under the item and its seat never reach above the item itself.
  const fitted = { ...after }
  if (
    fitted.clearanceUnder !== undefined &&
    fitted.clearanceUnder >= fitted.height
  )
    fitted.clearanceUnder = Math.max(0, fitted.height - 50)
  if (fitted.seatHeight !== undefined && fitted.seatHeight > fitted.height)
    fitted.seatHeight = fitted.height
  if (shape.kind === 'l' && fitted.shape.kind === 'l')
    return {
      ...fitted,
      shape: {
        ...fitted.shape,
        cutWidth: scaled(shape.cutWidth, before.width, fitted.width),
        cutDepth: scaled(shape.cutDepth, before.depth, fitted.depth),
      },
    }
  if (shape.kind === 'u' && fitted.shape.kind === 'u')
    return {
      ...fitted,
      shape: {
        ...fitted.shape,
        // Two arms and a notch between them: an arm is less than half the width.
        armWidth: Math.min(
          Math.ceil(fitted.width / 2) - 1,
          scaled(shape.armWidth, before.width, fitted.width),
        ),
        seatDepth: scaled(shape.seatDepth, before.depth, fitted.depth),
      },
    }
  return fitted
}
