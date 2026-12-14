import { useRef } from 'react'
import { cropKeyDelta, moveCropEdge, setCropEdge } from './prepare'
import {
  cornerKeyDelta,
  drawnCrop,
  moveCropCorner,
  setCropCorner,
  startsNewCrop,
} from './cropHandles'
import type { PointerEvent, KeyboardEvent } from 'react'
import type { CropCorner, SharePoint } from './cropHandles'
import type { Crop, CropEdge } from './prepare'

/** Marks a handle, so a press on it does not start drawing a new crop. */
export const CROP_HANDLE_ATTRIBUTE = 'data-crop-handle'

/**
 * The crop moved with the pointer or the keyboard: each edge is a slider (the arrow keys along
 * its axis), each corner moves two edges (all four arrow keys), Shift for bigger steps; a drag on
 * the picture outside the crop (anywhere while there is none) draws a new one. Browser only.
 */
export function useCropDrag(crop: Crop, onCrop: (crop: Crop) => void) {
  const frame = useRef<HTMLDivElement>(null)
  const drawFrom = useRef<SharePoint | null>(null)
  const pointAt = (event: PointerEvent): SharePoint | null => {
    const box = frame.current?.getBoundingClientRect()
    if (!box || box.width === 0 || box.height === 0) return null
    return {
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
    }
  }
  const capture = (event: PointerEvent<HTMLElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const dragging = (event: PointerEvent<HTMLElement>) =>
    event.currentTarget.hasPointerCapture(event.pointerId)
  const handle = (
    onPoint: (point: SharePoint) => Crop,
    onKey: (event: KeyboardEvent<HTMLElement>) => Crop | null,
  ) => ({
    [CROP_HANDLE_ATTRIBUTE]: '',
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      capture(event)
      event.currentTarget.focus()
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (!dragging(event)) return
      const point = pointAt(event)
      if (point) onCrop(onPoint(point))
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const next = onKey(event)
      if (next === null) return
      event.preventDefault()
      onCrop(next)
    },
  })
  return {
    frame,
    /** The frame itself: a drag outside the crop draws a new one. */
    surface: {
      onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return
        const target = event.target as HTMLElement
        if (target.closest(`[${CROP_HANDLE_ATTRIBUTE}]`)) return
        const point = pointAt(event)
        if (!point || !startsNewCrop(crop, point)) return
        capture(event)
        drawFrom.current = point
      },
      onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
        const from = drawFrom.current
        if (!from || !dragging(event)) return
        const point = pointAt(event)
        const drawn = point && drawnCrop(from, point)
        if (drawn) onCrop(drawn)
      },
      onPointerUp: () => {
        drawFrom.current = null
      },
      onPointerCancel: () => {
        drawFrom.current = null
      },
    },
    edge: (edge: CropEdge) =>
      handle(
        (point) =>
          setCropEdge(
            crop,
            edge,
            edge === 'left' || edge === 'right' ? point.x : point.y,
          ),
        (event) => {
          const delta = cropKeyDelta(edge, event.key, event.shiftKey)
          return delta === null ? null : moveCropEdge(crop, edge, delta)
        },
      ),
    corner: (corner: CropCorner) =>
      handle(
        (point) => setCropCorner(crop, corner, point),
        (event) => {
          const delta = cornerKeyDelta(event.key, event.shiftKey)
          return delta === null ? null : moveCropCorner(crop, corner, delta)
        },
      ),
  }
}
