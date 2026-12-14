import { useEffect, useRef, useState } from 'react'
import { formatLength, mmToPx, pxToMm, vec, wallCentreLength } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { pickGridSteps } from '../canvas/grid'
import { EDGE_LABEL_OFFSET_PX } from '../canvas/roomView'
import { snapInPlan } from '../canvas/snapping'
import { wallEndAt } from '../canvas/wallEnds'
import { isSelectionLocked } from '../state/locksSlice'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { MIN_WALL_LENGTH_MM } from '../state/editorStore'
import { LengthInput } from './LengthInput'
import { useWallDivide } from '../hooks/useWallDivide'
import { DragHandle } from './DragHandle'

const ENDS = ['a', 'b'] as const

/**
 * The selected free wall as HTML controls over the canvas: a handle on each end
 * (drag it, or focus it and use the arrow keys) and its length, which can be typed.
 */
export function WallOverlay() {
  const isLockedSelection = useEditor(isSelectionLocked)
  const rootRef = useRef<HTMLDivElement>(null)
  const lengthButtonRef = useRef<HTMLButtonElement>(null)
  const store = useEditorStore()
  const wall = useEditor((state) =>
    state.selection?.kind === 'wall'
      ? (state.plan.walls.find((entry) => entry.id === state.selection?.id) ??
        null)
      : null,
  )
  const viewport = useEditor((state) => state.viewport)
  // Asked before the wall is known to be there: hooks run on every render.
  const divide = useWallDivide(wall?.id ?? '')
  const [isEditingLength, setIsEditingLength] = useState(false)
  const [returnFocus, setReturnFocus] = useState(false)

  useEffect(() => {
    if (!returnFocus) return
    lengthButtonRef.current?.focus()
    setReturnFocus(false)
  }, [returnFocus])

  // What is locked has no handles: there is nothing to drag or type.
  if (!wall || isLockedSelection) return null
  const wallId = wall.id
  const locale = getLocale()

  // The length sits beside the wall, clear of its thickness.
  const a = mmToPx(wall.a, viewport)
  const b = mmToPx(wall.b, viewport)
  const direction = vec.normalize(vec.sub(b, a))
  // Of the two sides, the one that is up on screen (or to the right, for a vertical wall).
  const normal =
    direction.x < 0 || (direction.x === 0 && direction.y > 0)
      ? { x: -direction.y, y: direction.x }
      : { x: direction.y, y: -direction.x }
  const labelGap =
    (wall.thickness / 2) * viewport.scale +
    EDGE_LABEL_OFFSET_PX +
    Math.abs(normal.x) * 22
  const labelAt = vec.add(
    vec.scale(vec.add(a, b), 0.5),
    vec.scale(normal, labelGap),
  )
  const lengthText = formatLength(wallCentreLength(wall), {
    unit: 'cm',
    locale,
  })
  const lengthName = m.editor_wall_edit_length({ length: `${lengthText} cm` })

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {ENDS.map((end, index) => {
        const px = end === 'a' ? a : b
        return (
          <DragHandle
            key={end}
            x={px.x}
            y={px.y}
            testId="wall-end-handle"
            label={m.editor_wall_end_label({ number: index + 1 })}
            overlayRef={rootRef}
            // Let go where the wall reaches from wall to wall: the room is divided, as when a wall is drawn.
            onDragEnd={divide.divideIfAcross}
            onDrag={(overlayPoint, snapOff) => {
              const state = store.getState()
              const current = state.plan.walls.find(
                (entry) => entry.id === wallId,
              )
              if (!current) return
              const planPoint = pxToMm(overlayPoint, state.viewport)
              const other = end === 'a' ? current.b : current.a
              const offset = snapInPlan(
                state.plan,
                state.viewport,
                [planPoint],
                {
                  disabled: snapOff,
                  excludeWallId: wallId,
                  // Lining up with the other end keeps the wall straight.
                  ownPoints: [other],
                },
              )
              const snapped = vec.add(planPoint, offset)
              state.moveWallEnd(
                wallId,
                end,
                // An end that almost reaches another wall joins it exactly.
                snapOff
                  ? snapped
                  : wallEndAt(
                      state.plan,
                      state.viewport,
                      other,
                      snapped,
                      planPoint,
                      wallId,
                    ),
              )
            }}
            onNudge={(dx, dy, isBig) => {
              const state = store.getState()
              const current = state.plan.walls.find(
                (entry) => entry.id === wallId,
              )
              if (!current) return
              const step =
                pickGridSteps(state.viewport.scale).minor * (isBig ? 10 : 1)
              state.moveWallEnd(wallId, end, {
                x: current[end].x + dx * step,
                y: current[end].y + dy * step,
              })
            }}
          />
        )
      })}

      <div
        className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: labelAt.x, top: labelAt.y }}
      >
        {isEditingLength ? (
          <LengthInput
            initialText={lengthText}
            minMm={MIN_WALL_LENGTH_MM}
            invalidText={m.editor_wall_length_invalid()}
            onClose={(keepFocus) => {
              setIsEditingLength(false)
              if (keepFocus) setReturnFocus(true)
            }}
            onSubmit={(lengthMm) => {
              if (!store.getState().setWallLength(wallId, lengthMm))
                return false
              divide.divideIfAcross()
              return true
            }}
          />
        ) : (
          <button
            ref={lengthButtonRef}
            type="button"
            data-testid="wall-length-button"
            aria-label={lengthName}
            title={lengthName}
            className="touch-area bg-card text-primary hover:bg-secondary focus-visible:ring-ring rounded-sm border px-1.5 py-0.5 text-xs leading-none font-medium whitespace-nowrap tabular-nums outline-none focus-visible:ring-2"
            onClick={() => setIsEditingLength(true)}
          >
            {lengthText} cm
          </button>
        )}
      </div>
    </div>
  )
}
