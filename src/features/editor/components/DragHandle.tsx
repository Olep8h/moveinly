import { useRef } from 'react'
import { vec } from '#/domain'
import type { KeyboardEvent, ReactNode, RefObject } from 'react'
import type { Point } from '#/domain'

/** A press that moves less than this does not move the handle. */
const DRAG_THRESHOLD_PX = 3

const ARROWS: Record<string, [number, number] | undefined> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

interface Drag {
  /** Where the press started, in client pixels. */
  start: Point
  /** From the pointer to the centre of the handle, in pixels: the handle must not jump under the pointer. */
  grabOffset: Point
  hasMoved: boolean
}

/**
 * A round handle laid over the canvas: drag it with the pointer, or focus it and use the arrow keys.
 * It reports where its centre is wanted, in pixels of the overlay it sits in.
 */
export function DragHandle(props: {
  /** Centre of the handle in overlay pixels. */
  x: number
  y: number
  label: string
  testId: string
  /** The overlay (same box as the canvas) the handle is positioned in. */
  overlayRef: RefObject<HTMLElement | null>
  /** The press that may become a drag has begun. */
  onDragStart?: () => void
  /** The drag is over (the handle was moved and let go). */
  onDragEnd?: () => void
  onDrag: (overlayPoint: Point, snapOff: boolean) => void
  /** An arrow key was pressed: a unit step, ten times bigger with Shift. */
  onNudge: (dx: number, dy: number, isBig: boolean) => void
  onDelete?: () => void
  className?: string
  children?: ReactNode
}) {
  const dragRef = useRef<Drag | null>(null)
  const endDrag = () => {
    const drag = dragRef.current
    dragRef.current = null
    if (drag?.hasMoved) props.onDragEnd?.()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const arrow = ARROWS[event.key]
    if (arrow) props.onNudge(arrow[0], arrow[1], event.shiftKey)
    else if (
      props.onDelete &&
      (event.key === 'Delete' || event.key === 'Backspace')
    )
      props.onDelete()
    else return
    // Handled here: the editor-wide shortcuts must not also act on the selection.
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <button
      type="button"
      data-testid={props.testId}
      aria-label={props.label}
      title={props.label}
      className={`bg-card border-primary focus-visible:ring-ring touch-area pointer-events-auto absolute flex size-3 -translate-x-1/2 -translate-y-1/2 cursor-move touch-none items-center justify-center rounded-full border-2 outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${props.className ?? ''}`}
      style={{ left: props.x, top: props.y }}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        props.onDragStart?.()
        const box = event.currentTarget.getBoundingClientRect()
        dragRef.current = {
          start: { x: event.clientX, y: event.clientY },
          grabOffset: {
            x: box.left + box.width / 2 - event.clientX,
            y: box.top + box.height / 2 - event.clientY,
          },
          hasMoved: false,
        }
      }}
      onPointerMove={(event) => {
        const drag = dragRef.current
        const overlay = props.overlayRef.current
        if (!drag || !overlay) return
        const pointer = { x: event.clientX, y: event.clientY }
        if (
          !drag.hasMoved &&
          vec.distance(pointer, drag.start) < DRAG_THRESHOLD_PX
        )
          return
        drag.hasMoved = true
        const rect = overlay.getBoundingClientRect()
        props.onDrag(
          {
            x: pointer.x + drag.grabOffset.x - rect.left,
            y: pointer.y + drag.grabOffset.y - rect.top,
          },
          event.altKey,
        )
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onKeyDown={onKeyDown}
    >
      {props.children}
    </button>
  )
}
