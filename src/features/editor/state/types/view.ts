import type { Point, Viewport } from '#/domain'

export interface CanvasSize {
  width: number
  height: number
}

/** Pan, zoom and the size of the canvas. */
export interface ViewSlice {
  viewport: Viewport
  /** Size of the canvas element in pixels; null until it has been laid out. */
  canvasSize: CanvasSize | null
  /** Space is held: dragging pans whatever the tool. */
  isPanKeyHeld: boolean

  setPanKeyHeld: (held: boolean) => void
  setCanvasSize: (size: CanvasSize) => void
  /** Moves the view by a distance in screen pixels. */
  panBy: (dx: number, dy: number) => void
  /** Zooms around a screen point (the canvas centre by default). */
  zoomBy: (factor: number, anchor?: Point) => void
  /** Shows the whole plan, clear of the panels; for an empty plan, the origin at the default scale. */
  resetView: () => void
}
