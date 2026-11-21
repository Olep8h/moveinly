// Sizes and small helpers the shapes of the plan share: when a label is drawn, how wide it is,
// what colour a room has.
import { mmToPx } from '#/domain'
import { canvasTheme } from '../../theme'
import type { Point, Viewport } from '#/domain'

/** An edge shorter than this on screen gets no dimension label. */
export const MIN_LABELLED_EDGE_PX = 48

export const LABEL_FONT_SIZE = 12

export const LABEL_BOX_WIDTH = 160

/** A room smaller than this on screen gets no name and area label. */
export const MIN_CAPTION_WIDTH_PX = 80

export const MIN_CAPTION_HEIGHT_PX = 44

export function toFlatPx(
  points: ReadonlyArray<Point>,
  viewport: Viewport,
): number[] {
  return points.flatMap((point) => {
    const px = mmToPx(point, viewport)
    return [px.x, px.y]
  })
}

export function roomFillColor(
  isSelected: boolean,
  isTranslucent: boolean,
  isOutdoor: boolean,
): string {
  // Outdoor space is not white: a balcony reads as outside the flat.
  if (isOutdoor && !isSelected && !isTranslucent) return canvasTheme.outdoorFill
  if (isTranslucent) {
    return isSelected
      ? canvasTheme.selectedRoomFillOverImage
      : canvasTheme.roomFillOverImage
  }
  return isSelected ? canvasTheme.selectedRoomFill : canvasTheme.roomFill
}

let measuringContext: CanvasRenderingContext2D | null | undefined

/** Width of a label in pixels, as the canvas will draw it. */
export function labelWidth(text: string, isBold: boolean): number {
  measuringContext ??= document.createElement('canvas').getContext('2d')
  if (!measuringContext) return text.length * LABEL_FONT_SIZE * 0.6
  measuringContext.font = `${isBold ? '500' : 'normal'} ${LABEL_FONT_SIZE}px ${canvasTheme.fontFamily}`
  return measuringContext.measureText(text).width
}

/** Space around the text of a caption inside its backing, in pixels. */
export const CAPTION_PADDING_PX = 5

export const CAPTION_LINE_PX = 18

/** A furniture item smaller than this on screen gets no name. */
export const MIN_ITEM_LABEL_WIDTH_PX = 44

export const MIN_ITEM_LABEL_HEIGHT_PX = 18
