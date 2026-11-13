import { useRef } from 'react'
import { RotateCw } from 'lucide-react'
import { mmToPx, normalizeRotation } from '#/domain'
import { m } from '#/paraglide/messages'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { ITEM_ROTATION_STEP_DEG } from '../state/editorStore'
import { DragHandle } from './DragHandle'

/** How far behind the back of the item its rotate handle floats, in pixels. */
const HANDLE_GAP_PX = 22

/**
 * The rotate handle of the selected furniture item, laid over the canvas behind the item's back:
 * drag it around the item, or focus it and use the left and right arrow keys.
 */
export function ItemOverlay() {
  const rootRef = useRef<HTMLDivElement>(null)
  const store = useEditorStore()
  const item = useEditor((state) =>
    state.selection?.kind === 'item'
      ? (state.plan.items.find((entry) => entry.id === state.selection?.id) ??
        null)
      : null,
  )
  const viewport = useEditor((state) => state.viewport)

  if (!item) return null
  const itemId = item.id
  const centre = mmToPx(item, viewport)
  const angle = (item.rotation * Math.PI) / 180
  // Unturned, the back of an item faces the top of the screen.
  const back = { x: Math.sin(angle), y: -Math.cos(angle) }
  const reach = (item.depth / 2) * viewport.scale + HANDLE_GAP_PX

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <DragHandle
        x={centre.x + back.x * reach}
        y={centre.y + back.y * reach}
        testId="item-rotate-handle"
        label={m.editor_item_rotate_handle()}
        overlayRef={rootRef}
        className="size-5! cursor-grab active:cursor-grabbing"
        onDrag={(overlayPoint, snapOff) => {
          const state = store.getState()
          const current = state.plan.items.find((entry) => entry.id === itemId)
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
          state.setItemRotation(itemId, normalizeRotation(snapped))
        }}
        onNudge={(dx, _dy, isBig) => {
          if (dx === 0) return
          store
            .getState()
            .rotateItem(itemId, dx * (isBig ? 90 : ITEM_ROTATION_STEP_DEG))
        }}
      >
        <RotateCw className="text-primary size-3" aria-hidden="true" />
      </DragHandle>
    </div>
  )
}
