import { useRef } from 'react'
import { cropKeyDelta, moveCropEdge, setCropEdge } from './prepare'
import type { PointerEvent, KeyboardEvent } from 'react'
import type { Crop, CropEdge } from './prepare'

/**
 * The crop's four edges, moved with the pointer (drag a handle) or the keyboard (each handle is a
 * slider: the arrow keys along its axis, Shift for bigger steps). Browser only.
 */
export function useCropDrag(crop: Crop, onCrop: (crop: Crop) => void) {
  const frame = useRef<HTMLDivElement>(null)
  const shareAt = (edge: CropEdge, event: PointerEvent) => {
    const box = frame.current?.getBoundingClientRect()
    if (!box || box.width === 0 || box.height === 0) return null
    return edge === 'left' || edge === 'right'
      ? (event.clientX - box.left) / box.width
      : (event.clientY - box.top) / box.height
  }
  return {
    frame,
    handle: (edge: CropEdge) => ({
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        event.currentTarget.focus()
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
        const share = shareAt(edge, event)
        if (share !== null) onCrop(setCropEdge(crop, edge, share))
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        const delta = cropKeyDelta(edge, event.key, event.shiftKey)
        if (delta === null) return
        event.preventDefault()
        onCrop(moveCropEdge(crop, edge, delta))
      },
    }),
  }
}
