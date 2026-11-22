import { useRef } from 'react'
import {
  formatLength,
  mmToPx,
  openingHostLine,
  pointOnHost,
  pxToMm,
  vec,
} from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { pickGridSteps } from '../canvas/grid'
import { isSelectionLocked } from '../state/locksSlice'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { DragHandle } from './DragHandle'

const ENDS = ['start', 'end'] as const
/** Arrow keys on a handle change the width by a centimetre, or ten with Shift. */
const NUDGE_MM = 10
/** How far from the wall the width is shown, in pixels. */
const BADGE_GAP_PX = 34

/**
 * The selected door or window as HTML controls over the canvas: a handle on each of its ends
 * (drag it, or focus it and use the arrow keys) changes its width, which is shown beside it.
 */
export function OpeningOverlay() {
  const isLockedSelection = useEditor(isSelectionLocked)
  const rootRef = useRef<HTMLDivElement>(null)
  const store = useEditorStore()
  const opening = useEditor((state) =>
    state.selection?.kind === 'opening'
      ? (state.plan.openings.find(
          (entry) => entry.id === state.selection?.id,
        ) ?? null)
      : null,
  )
  const plan = useEditor((state) => state.plan)
  const viewport = useEditor((state) => state.viewport)

  const line = opening && openingHostLine(plan, opening.host)
  // What is locked has no handles: there is nothing to drag or type.
  if (!opening || !line || isLockedSelection) return null
  const openingId = opening.id
  const middle = (line.bandFrom + line.bandTo) / 2
  const places = {
    start: opening.offset,
    end: opening.offset + opening.width,
  }

  /** The opening and its wall as they are right now (a drag outlives the render it began in). */
  const current = () => {
    const state = store.getState()
    const entry = state.plan.openings.find((o) => o.id === openingId)
    const host = entry && openingHostLine(state.plan, entry.host)
    return entry && host ? { state, entry, host } : null
  }

  // The width goes outside the wall (for a room: away from the room), beyond the length of
  // the wall that is written there.
  const isBandBehind = line.bandFrom < 0
  const face = isBandBehind ? line.bandFrom : line.bandTo
  const outward = vec.scale(line.normal, isBandBehind ? -1 : 1)
  const badgeAt = mmToPx(
    pointOnHost(line, opening.offset + opening.width / 2, face),
    viewport,
  )
  const width = formatLength(opening.width, { unit: 'cm', locale: getLocale() })

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <output
        data-testid="opening-size"
        className="bg-card text-primary absolute -translate-x-1/2 -translate-y-1/2 rounded-sm border px-1.5 py-0.5 text-xs leading-none font-medium whitespace-nowrap tabular-nums"
        style={{
          left:
            badgeAt.x + outward.x * (BADGE_GAP_PX + Math.abs(outward.x) * 14),
          top: badgeAt.y + outward.y * BADGE_GAP_PX,
        }}
      >
        {width} cm
      </output>

      {ENDS.map((end, index) => {
        const px = mmToPx(pointOnHost(line, places[end], middle), viewport)
        return (
          <DragHandle
            key={end}
            x={px.x}
            y={px.y}
            testId="opening-end-handle"
            label={m.editor_opening_end_handle({ number: index + 1 })}
            overlayRef={rootRef}
            className="size-2.5! cursor-pointer rounded-[2px]!"
            onDrag={(overlayPoint, snapOff) => {
              const now = current()
              if (!now) return
              // Only the place along the wall matters, so that is what is put on the grid:
              // snapping the point itself would pull the end towards furniture across the room.
              const along = vec.dot(
                vec.sub(
                  pxToMm(overlayPoint, now.state.viewport),
                  now.host.start,
                ),
                now.host.direction,
              )
              const step = snapOff
                ? 1
                : pickGridSteps(now.state.viewport.scale).minor
              now.state.resizeOpening(
                openingId,
                end,
                Math.round(along / step) * step,
              )
            }}
            onNudge={(dx, dy, isBig) => {
              const now = current()
              if (!now) return
              // The arrow that points along the wall moves the end that way.
              const way = vec.dot({ x: dx, y: dy }, now.host.direction)
              if (Math.abs(way) < 0.5) return
              const place =
                end === 'start'
                  ? now.entry.offset
                  : now.entry.offset + now.entry.width
              now.state.resizeOpening(
                openingId,
                end,
                place + Math.sign(way) * NUDGE_MM * (isBig ? 10 : 1),
              )
            }}
          />
        )
      })}
    </div>
  )
}
