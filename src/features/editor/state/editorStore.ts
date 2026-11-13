import { createStore } from 'zustand/vanilla'
import { createEmptyPlan, zoomAt } from '#/domain'
import type { PlanDocument, Point, Viewport } from '#/domain'

/** Initial zoom: 1 m of the plan takes 100 px. */
export const DEFAULT_SCALE = 0.1

export interface CanvasSize {
  width: number
  height: number
}

export interface EditorState {
  plan: PlanDocument
  viewport: Viewport
  /** Size of the canvas element in pixels; null until it has been laid out. */
  canvasSize: CanvasSize | null

  setCanvasSize: (size: CanvasSize) => void
  /** Moves the view by a distance in screen pixels. */
  panBy: (dx: number, dy: number) => void
  /** Zooms around a screen point (the canvas centre by default). */
  zoomBy: (factor: number, anchor?: Point) => void
  resetView: () => void
}

/** The default view: plan origin in the middle of the canvas. */
function defaultViewport(size: CanvasSize | null): Viewport {
  return {
    scale: DEFAULT_SCALE,
    offsetX: size ? size.width / 2 : 0,
    offsetY: size ? size.height / 2 : 0,
  }
}

function centreOf(size: CanvasSize | null): Point {
  return size ? { x: size.width / 2, y: size.height / 2 } : { x: 0, y: 0 }
}

/** One store per open editor, so nothing is shared between server requests or editor instances. */
export function createEditorStore() {
  return createStore<EditorState>()((set) => ({
    plan: createEmptyPlan(),
    viewport: defaultViewport(null),
    canvasSize: null,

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
  }))
}

export type EditorStore = ReturnType<typeof createEditorStore>
