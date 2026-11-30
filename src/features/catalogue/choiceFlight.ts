// The flight of a chosen product: its photo from the card to the item's place on the screen, then
// the outline turning from the stand-in's size into the product's. Page coordinates throughout.
import type { Point } from '#/domain'

/** The attribute of a row's photo: the flight starts from it. */
export const PHOTO_ATTRIBUTE = 'data-product-photo'

export interface ChoiceFlightPlan {
  imageUrl: string | null
  /** The card's photo on the page. */
  from: { left: number; top: number; width: number; height: number }
  /** The item's centre on the page, where it landed. */
  to: Point
  /** The product's footprint on the screen, and the stand-in's against it (as scales). */
  outline: {
    width: number
    height: number
    fromScaleX: number
    fromScaleY: number
    rotation: number
  }
}

type Box = { width: number; depth: number; rotation: number }

/** The flight's plan; `pixelsPerMm` is the view's scale times the stage's. */
export function flightPlanOf(input: {
  imageUrl: string | null
  photo: { left: number; top: number; width: number; height: number }
  to: Point
  before: Pick<Box, 'width' | 'depth'>
  after: Box
  pixelsPerMm: number
}): ChoiceFlightPlan {
  const { before, after, pixelsPerMm } = input
  return {
    imageUrl: input.imageUrl,
    from: {
      left: input.photo.left,
      top: input.photo.top,
      width: input.photo.width,
      height: input.photo.height,
    },
    to: input.to,
    outline: {
      width: after.width * pixelsPerMm,
      height: after.depth * pixelsPerMm,
      fromScaleX: before.width / after.width,
      fromScaleY: before.depth / after.depth,
      rotation: after.rotation,
    },
  }
}
