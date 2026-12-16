import {
  boundingBox,
  fitViewport,
  planBounds,
  visibleUnderlayBounds,
  zoomAt,
} from '#/domain'
import {
  DEFAULT_SCALE,
  FIT_MARGIN,
  MAX_FIT_SCALE,
  PANEL_INSETS_PX,
  WIDE_CANVAS_PX,
} from './constants'
import type {
  ImageSize,
  PlanDocument,
  Point,
  ViewInsets,
  Viewport,
} from '#/domain'
import type { CanvasSize, SetState, ViewSlice } from './types'

/** The default view: plan origin in the middle of the canvas. */
function defaultViewport(size: CanvasSize | null): Viewport {
  return {
    scale: DEFAULT_SCALE,
    offsetX: size ? size.width / 2 : 0,
    offsetY: size ? size.height / 2 : 0,
  }
}

/**
 * Room the panels take at each side of a canvas of this size. On a narrow one the side panels are
 * folded or overlap the plan anyway. The right panel is there only while something is selected:
 * `rightPanel` false leaves its side free (a new item is selected, so placing one keeps it).
 */
export function panelInsets(size: CanvasSize, rightPanel = true): ViewInsets {
  const isWide = size.width >= WIDE_CANVAS_PX
  return {
    left: isWide ? PANEL_INSETS_PX.left : 0,
    right: isWide && rightPanel ? PANEL_INSETS_PX.right : 0,
    top: PANEL_INSETS_PX.top,
    bottom: PANEL_INSETS_PX.bottom,
  }
}

/** The view that shows everything drawn on the plan, clear of the panels; the default view for an empty plan. */
export function fittedViewport(
  plan: PlanDocument,
  size: CanvasSize | null,
  /** The plan image, when it is loaded: its shown (cropped) part is part of what the user wants to see. */
  image: ImageSize | null = null,
  /** Whether the right panel is open (something is selected): the plan keeps clear of it. */
  rightPanel = false,
  /** More room below, px: for "Divide it with walls", taller than the hint line. */
  below = 0,
): Viewport {
  const drawn = planBounds(plan)
  const picture =
    plan.underlay && image ? visibleUnderlayBounds(plan.underlay, image) : null
  const corners = [
    ...(drawn
      ? [
          { x: drawn.minX, y: drawn.minY },
          { x: drawn.maxX, y: drawn.maxY },
        ]
      : []),
    ...(picture
      ? [
          { x: picture.x, y: picture.y },
          { x: picture.x + picture.width, y: picture.y + picture.height },
        ]
      : []),
  ]
  const box = boundingBox(corners)
  if (!box || !size) return defaultViewport(size)
  const insets = panelInsets(size, rightPanel)
  const pad = Math.max(box.maxX - box.minX, box.maxY - box.minY) * FIT_MARGIN
  return fitViewport(
    {
      minX: box.minX - pad,
      minY: box.minY - pad,
      maxX: box.maxX + pad,
      maxY: box.maxY + pad,
    },
    size,
    { ...insets, bottom: insets.bottom + below },
    { maxScale: MAX_FIT_SCALE },
  )
}

/**
 * The plan image as the view a plan opens on counts it: only a cut-down one (`underlay.crop`, the
 * part around the rooms), which is part of the plan; a whole sheet is left to "Show the whole plan".
 */
export function openingImage(
  plan: PlanDocument,
  image: ImageSize | null,
): ImageSize | null {
  return plan.underlay?.crop ? image : null
}

export function sameViewport(a: Viewport, b: Viewport): boolean {
  return (
    a.scale === b.scale && a.offsetX === b.offsetX && a.offsetY === b.offsetY
  )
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
        // Set the view on first layout only (on the plan that was opened, if there is one);
        // later resizes must not move the plan.
        return state.canvasSize === null
          ? {
              canvasSize: size,
              viewport: fittedViewport(
                state.plan,
                size,
                openingImage(state.plan, state.underlayImage),
                state.selection !== null,
              ),
            }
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
      set((state) => ({
        viewport: fittedViewport(
          state.plan,
          state.canvasSize,
          state.underlayImage,
          state.selection !== null,
        ),
      })),
  }
}
