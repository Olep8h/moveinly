import { zoomAt } from '#/domain'
import { DEFAULT_SCALE } from './constants'
import type { Point, Viewport } from '#/domain'
import type { CanvasSize, SetState, ViewSlice } from './types'

/** The default view: plan origin in the middle of the canvas. */
function defaultViewport(size: CanvasSize | null): Viewport {
  return {
    scale: DEFAULT_SCALE,
    offsetX: size ? size.width / 2 : 0,
    offsetY: size ? size.height / 2 : 0,
  }
}

export function centreOf(size: CanvasSize | null): Point {
  return size ? { x: size.width / 2, y: size.height / 2 } : { x: 0, y: 0 }
}

export function createViewSlice(set: SetState): ViewSlice {
  return {
    viewport: defaultViewport(null),
    canvasSize: null,
    isPanKeyHeld: false,

    setPanKeyHeld: (isPanKeyHeld) => set({ isPanKeyHeld }),

    setCanvasSize: (size) =>
      set((state) => {
        if (!(size.width > 0) || !(size.height > 0)) return state
        // Centre the view on first layout only; later resizes must not move the plan.
        return state.canvasSize === null
          ? { canvasSize: size, viewport: defaultViewport(size) }
          : { canvasSize: size }
      }),

    panBy: (dx, dy) =>
      set((state) => ({
        viewport: {
          ...state.viewport,
          offsetX: state.viewport.offsetX + dx,
          offsetY: state.viewport.offsetY + dy,
        },
      })),

    zoomBy: (factor, anchor) =>
      set((state) => ({
        viewport: zoomAt(
          state.viewport,
          anchor ?? centreOf(state.canvasSize),
          factor,
        ),
      })),

    resetView: () =>
      set((state) => ({ viewport: defaultViewport(state.canvasSize) })),
  }
}
