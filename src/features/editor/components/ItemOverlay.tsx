import { useRef } from 'react'
import { RotateCw } from 'lucide-react'
import {
  boundingBox,
  formatLength,
  itemPolygon,
  mmToPx,
  normalizeRotation,
  pxToMm,
  resizeFootprint,
  vec,
} from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { snapInPlan } from '../canvas/snapping'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import {
  ITEM_ROTATION_STEP_DEG,
  MAX_ITEM_SIZE_MM,
  MIN_ITEM_SIZE_MM,
} from '../state/editorStore'
import { DragHandle } from './DragHandle'
import type { Footprint, Item, Point, ResizeHandle, Structure } from '#/domain'

/** How far behind the back of the item its rotate handle floats, in pixels. */
const HANDLE_GAP_PX = 22
/** A side shorter than this on screen has no handle in its middle: the corner handles would crowd it. */
const MIN_SIDE_FOR_HANDLE_PX = 44
/** Sizes set by dragging are whole centimetres, unless snapping is off. */
const RESIZE_STEP_MM = 10
/** Arrow keys on a resize handle change the size by a centimetre, or ten with Shift. */
const NUDGE_MM = 10

/** The eight places an item can be resized from, in its own axes (x along the width, y from back to front). */
const RESIZE_HANDLES: ReadonlyArray<ResizeHandle & { label: () => string }> = [
  { x: -1, y: -1, label: m.editor_side_back_left },
  { x: 0, y: -1, label: m.editor_side_back },
  { x: 1, y: -1, label: m.editor_side_back_right },
  { x: 1, y: 0, label: m.editor_side_right },
  { x: 1, y: 1, label: m.editor_side_front_right },
  { x: 0, y: 1, label: m.editor_side_front },
  { x: -1, y: 1, label: m.editor_side_front_left },
  { x: -1, y: 0, label: m.editor_side_left },
]

/** Where a resize handle of an item is on the plan. */
function handlePoint(item: Footprint, handle: ResizeHandle): Point {
  const angle = (item.rotation * Math.PI) / 180
  const local = {
    x: (handle.x * item.width) / 2,
    y: (handle.y * item.depth) / 2,
  }
  return {
    x: item.x + local.x * Math.cos(angle) - local.y * Math.sin(angle),
    y: item.y + local.x * Math.sin(angle) + local.y * Math.cos(angle),
  }
}

/**
 * Handles of the selected furniture item or column, laid over the canvas: a round one behind its back
 * turns it, square ones on its sides and corners resize it. Each can be dragged, or focused
 * and moved with the arrow keys. The current size is shown under the item.
 */
export function ItemOverlay() {
  const rootRef = useRef<HTMLDivElement>(null)
  /** The item as it was when the current resize drag began. */
  const dragStartRef = useRef<Item | Structure | null>(null)
  const store = useEditorStore()
  const item = useEditor((state) =>
    state.selection?.kind === 'item'
      ? (state.plan.items.find((entry) => entry.id === state.selection?.id) ??
        null)
      : null,
  )
  const structure = useEditor((state) =>
    state.selection?.kind === 'structure'
      ? (state.plan.structures.find(
          (entry) => entry.id === state.selection?.id,
        ) ?? null)
      : null,
  )
  const viewport = useEditor((state) => state.viewport)

  // A column is placed, turned and sized exactly like an item: same handles.
  const target = item ?? structure
  if (!target) return null
  const isStructure = item === null
  const itemId = target.id
  const locale = getLocale()
  const centre = mmToPx(target, viewport)
  const angle = (target.rotation * Math.PI) / 180
  // Unturned, the back of an target faces the top of the screen.
  const back = { x: Math.sin(angle), y: -Math.cos(angle) }
  const reach = (target.depth / 2) * viewport.scale + HANDLE_GAP_PX
  const box = boundingBox(itemPolygon(target))
  const bottom = box ? mmToPx({ x: target.x, y: box.maxY }, viewport) : centre
  const size = [target.width, target.depth]
    .map((mm) => formatLength(mm, { unit: 'cm', locale }))
    .join(' × ')

  const currentItem = (): Item | Structure | undefined => {
    const { plan } = store.getState()
    return isStructure
      ? plan.structures.find((entry) => entry.id === itemId)
      : plan.items.find((entry) => entry.id === itemId)
  }

  /** Turns the item or column to an angle, or by an angle. */
  const turnTo = (degrees: number) => {
    const state = store.getState()
    if (isStructure) state.setStructureRotation(itemId, degrees)
    else state.setItemRotation(itemId, degrees)
  }

  /**
   * Resizes the item so that the handle follows a plan point. `from` is the footprint to resize:
   * during a drag always the one the drag began with, so that the side that stays put really
   * does (resizing from the previous pointer position would let rounding add up).
   */
  const resizeTo = (
    from: Item | Structure,
    handle: ResizeHandle,
    point: Point,
    step: number,
  ) => {
    const footprint = resizeFootprint(from, handle, point, {
      min: MIN_ITEM_SIZE_MM,
      max: MAX_ITEM_SIZE_MM,
      step,
    })
    const state = store.getState()
    if ('kind' in from && from.kind === 'column')
      state.setStructureFootprint(itemId, footprint)
    // The cut of a corner piece is scaled from the same item the sizes are.
    else state.setItemFootprint(itemId, footprint, from as Item)
  }

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <output
        data-testid="item-size"
        className="bg-card text-primary absolute -translate-x-1/2 rounded-sm border px-1.5 py-0.5 text-xs leading-none font-medium whitespace-nowrap tabular-nums"
        style={{ left: bottom.x, top: bottom.y + 10 }}
      >
        {size} cm
      </output>

      {RESIZE_HANDLES.filter((handle) => {
        // A side handle needs room between the two corner handles.
        const sidePx =
          (handle.x === 0
            ? target.width
            : handle.y === 0
              ? target.depth
              : Infinity) * viewport.scale
        return sidePx >= MIN_SIDE_FOR_HANDLE_PX
      }).map((handle) => {
        const px = mmToPx(handlePoint(target, handle), viewport)
        return (
          <DragHandle
            key={`${handle.x}/${handle.y}`}
            x={px.x}
            y={px.y}
            testId="item-resize-handle"
            label={m.editor_item_resize_handle({ side: handle.label() })}
            overlayRef={rootRef}
            className="size-2.5! cursor-pointer rounded-[2px]!"
            onDragStart={() => (dragStartRef.current = currentItem() ?? null)}
            onDrag={(overlayPoint, snapOff) => {
              const state = store.getState()
              const current = dragStartRef.current
              if (!current) return
              const point = pxToMm(overlayPoint, state.viewport)
              // An item standing square to the plan can have its side snapped to walls,
              // other furniture and the grid, like everything else that is dragged.
              const isSquare = current.rotation % 90 === 0
              if (isSquare && !snapOff) {
                const offset = snapInPlan(state.plan, state.viewport, [point], {
                  ...(isStructure
                    ? { excludeStructureId: itemId }
                    : { excludeItemId: itemId }),
                })
                resizeTo(current, handle, vec.add(point, offset), 1)
              } else {
                resizeTo(current, handle, point, snapOff ? 1 : RESIZE_STEP_MM)
              }
            }}
            onNudge={(dx, dy, isBig) => {
              const current = currentItem()
              if (!current) return
              // An arrow moves the handle along the item's own side nearest to that arrow,
              // by a whole step whatever the rotation.
              const turn = (current.rotation * Math.PI) / 180
              const alongWidth = dx * Math.cos(turn) + dy * Math.sin(turn)
              const alongDepth = -dx * Math.sin(turn) + dy * Math.cos(turn)
              const step = NUDGE_MM * (isBig ? 10 : 1)
              const local =
                Math.abs(alongWidth) >= Math.abs(alongDepth)
                  ? { x: Math.sign(alongWidth) * step, y: 0 }
                  : { x: 0, y: Math.sign(alongDepth) * step }
              resizeTo(
                current,
                handle,
                vec.add(handlePoint(current, handle), {
                  x: local.x * Math.cos(turn) - local.y * Math.sin(turn),
                  y: local.x * Math.sin(turn) + local.y * Math.cos(turn),
                }),
                1,
              )
            }}
          />
        )
      })}

      <DragHandle
        x={centre.x + back.x * reach}
        y={centre.y + back.y * reach}
        testId="item-rotate-handle"
        label={m.editor_item_rotate_handle()}
        overlayRef={rootRef}
        className="size-5! cursor-grab active:cursor-grabbing"
        onDrag={(overlayPoint, snapOff) => {
          const state = store.getState()
          const current = currentItem()
          if (!current) return
          const origin = mmToPx(current, state.viewport)
          const dx = overlayPoint.x - origin.x
          const dy = overlayPoint.y - origin.y
          if (dx === 0 && dy === 0) return
          // The handle points where the back of the item should face.
          const degrees = (Math.atan2(dx, -dy) * 180) / Math.PI
          const snapped = snapOff
            ? Math.round(degrees)
            : Math.round(degrees / ITEM_ROTATION_STEP_DEG) *
              ITEM_ROTATION_STEP_DEG
          turnTo(normalizeRotation(snapped))
        }}
        onNudge={(dx, _dy, isBig) => {
          if (dx === 0) return
          const current = currentItem()
          if (current)
            turnTo(
              current.rotation + dx * (isBig ? 90 : ITEM_ROTATION_STEP_DEG),
            )
        }}
      >
        <RotateCw className="text-primary size-3" aria-hidden="true" />
      </DragHandle>
    </div>
  )
}
