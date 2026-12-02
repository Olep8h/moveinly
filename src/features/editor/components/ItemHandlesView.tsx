import { useRef } from 'react'
import { RotateCw } from 'lucide-react'
import { boundingBox, formatLength, itemPolygon, mmToPx } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useItemHandles } from '../hooks/useItemHandles'
import { useEditor } from '../state/EditorStoreProvider'
import { DragHandle } from './DragHandle'
import { RESIZE_HANDLES, handlePoint, isHandleShown } from './itemHandles'
import type { Item, Structure } from '#/domain'

/**
 * How far behind the back of the item its rotate handle floats, in pixels: at least 24 px from
 * the handle in the middle of the back, so neither is in the other's way (WCAG 2.5.8, target spacing).
 */
const HANDLE_GAP_PX = 28

/**
 * The handles of one item or column: a round one behind its back turns it, square ones on its
 * sides and corners resize it. Each can be dragged, or focused and moved with the arrow keys.
 * The current size is shown under the item.
 */
export function ItemHandlesView(props: {
  target: Item | Structure
  isStructure: boolean
  /** False when the size is not the item's to change (it follows its product): no resize handles. */
  canResize?: boolean
}) {
  const { target } = props
  const rootRef = useRef<HTMLDivElement>(null)
  const viewport = useEditor((state) => state.viewport)
  const handles = useItemHandles({
    id: target.id,
    isStructure: props.isStructure,
  })

  const centre = mmToPx(target, viewport)
  const angle = (target.rotation * Math.PI) / 180
  // Unturned, the back of an item faces the top of the screen.
  const back = { x: Math.sin(angle), y: -Math.cos(angle) }
  const reach = (target.depth / 2) * viewport.scale + HANDLE_GAP_PX
  const box = boundingBox(itemPolygon(target))
  const bottom = box ? mmToPx({ x: target.x, y: box.maxY }, viewport) : centre
  const size = [target.width, target.depth]
    .map((mm) => formatLength(mm, { unit: 'cm', locale: getLocale() }))
    .join(' × ')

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

      {RESIZE_HANDLES.filter(
        (handle) =>
          props.canResize !== false &&
          isHandleShown(target, handle, viewport.scale),
      ).map((handle) => {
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
            onDragStart={handles.startResize}
            onDragEnd={handles.endResize}
            onDrag={(point, snapOff) =>
              handles.dragResize(handle, point, snapOff)
            }
            onNudge={(dx, dy, isBig) =>
              handles.nudgeResize(handle, { x: dx, y: dy }, isBig)
            }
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
        onDragStart={handles.startRotate}
        onDragEnd={handles.endRotate}
        onDrag={handles.dragRotate}
        onNudge={(dx, _dy, isBig) => handles.nudgeRotate(dx, isBig)}
      >
        <RotateCw className="text-primary size-3" aria-hidden="true" />
      </DragHandle>
    </div>
  )
}
