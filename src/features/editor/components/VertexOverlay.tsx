import { useRef } from 'react'
import { Plus } from 'lucide-react'
import { mmToPx, pxToMm, vec } from '#/domain'
import { m } from '#/paraglide/messages'
import { pickGridSteps } from '../canvas/grid'
import { snapInPlan } from '../canvas/snapping'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import type { KeyboardEvent, PointerEvent } from 'react'

/** An edge shorter than this on screen gets no "add corner" button. */
const MIN_EDGE_FOR_ADD_PX = 64

/**
 * Corners of the selected room as HTML controls over the canvas.
 * Each corner is a handle: drag it, or focus it and use the arrow keys; Delete removes it.
 * A plus button in the middle of each wall adds a corner there.
 */
export function VertexOverlay() {
  const rootRef = useRef<HTMLDivElement>(null)
  const draggedPointIdRef = useRef<string | null>(null)

  const store = useEditorStore()
  const room = useEditor(
    (state) =>
      state.plan.rooms.find(
        (candidate) => candidate.id === state.selectedRoomId,
      ) ?? null,
  )
  const viewport = useEditor((state) => state.viewport)
  const insertRoomPoint = useEditor((state) => state.insertRoomPoint)

  if (!room) return null
  const roomId = room.id

  const onPointerMove = (
    event: PointerEvent<HTMLButtonElement>,
    pointId: string,
  ) => {
    const root = rootRef.current
    if (draggedPointIdRef.current !== pointId || !root) return
    const state = store.getState()
    const current = state.plan.rooms.find(
      (candidate) => candidate.id === roomId,
    )
    if (!current) return

    const rect = root.getBoundingClientRect()
    const planPoint = pxToMm(
      { x: event.clientX - rect.left, y: event.clientY - rect.top },
      state.viewport,
    )
    const offset = snapInPlan(state.plan, state.viewport, [planPoint], {
      disabled: event.altKey,
      excludeRoomId: roomId,
      // Lining up with the room's other corners keeps its walls straight.
      ownPoints: current.points.filter((point) => point.id !== pointId),
    })
    state.moveRoomPoint(roomId, pointId, vec.add(planPoint, offset))
  }

  const onKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    pointId: string,
  ) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const state = store.getState()
    const point = state.plan.rooms
      .find((candidate) => candidate.id === roomId)
      ?.points.find((candidate) => candidate.id === pointId)
    if (!point) return
    const step =
      pickGridSteps(state.viewport.scale).minor * (event.shiftKey ? 10 : 1)

    const moves: Record<string, [number, number] | undefined> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    const move = moves[event.key]
    if (move) {
      state.moveRoomPoint(roomId, pointId, {
        x: point.x + move[0] * step,
        y: point.y + move[1] * step,
      })
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      state.removeRoomPoint(roomId, pointId)
    } else {
      return
    }
    // Handled here: the editor-wide shortcuts must not also delete the room.
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {room.points.map((point, index) => {
        const px = mmToPx(point, viewport)
        const next = room.points[(index + 1) % room.points.length]
        const middle = mmToPx(vec.scale(vec.add(point, next), 0.5), viewport)
        const canAddCorner =
          vec.distance(point, next) * viewport.scale >= MIN_EDGE_FOR_ADD_PX
        const label = m.editor_corner_label({ number: index + 1 })

        return (
          <div key={point.id}>
            <button
              type="button"
              data-testid="corner-handle"
              aria-label={label}
              title={label}
              className="bg-card border-primary focus-visible:ring-ring pointer-events-auto absolute size-3 -translate-x-1/2 -translate-y-1/2 cursor-move touch-none rounded-full border-2 outline-none focus-visible:ring-2 focus-visible:ring-offset-1"
              style={{ left: px.x, top: px.y }}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId)
                draggedPointIdRef.current = point.id
              }}
              onPointerMove={(event) => onPointerMove(event, point.id)}
              onPointerUp={() => (draggedPointIdRef.current = null)}
              onPointerCancel={() => (draggedPointIdRef.current = null)}
              onKeyDown={(event) => onKeyDown(event, point.id)}
            />
            {canAddCorner && (
              <button
                type="button"
                data-testid="add-corner"
                aria-label={m.editor_add_corner()}
                title={m.editor_add_corner()}
                className="bg-card text-primary hover:bg-secondary focus-visible:ring-ring pointer-events-auto absolute flex size-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border opacity-70 outline-none hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2"
                style={{ left: middle.x, top: middle.y }}
                onClick={() => insertRoomPoint(roomId, point.id)}
              >
                <Plus className="size-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
