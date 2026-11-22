import { formatLength } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { roomEdgeLabels } from '../canvas/roomView'
import { isSelectionLocked } from '../state/locksSlice'
import { useEditor } from '../state/EditorStoreProvider'
import { DimensionButton } from './DimensionButton'
import { LengthInput } from './LengthInput'
import { useEdgeEditing } from './useEdgeEditing'

/**
 * Dimensions of the selected room as HTML controls over the canvas:
 * a button per wall that turns into an input for typing the exact length in centimetres.
 * With the focus on a button, the arrow keys move that wall.
 */
export function DimensionOverlay() {
  const isLockedSelection = useEditor(isSelectionLocked)
  const room = useEditor(
    (state) =>
      state.plan.rooms.find(
        (candidate) => candidate.id === state.selectedRoomId,
      ) ?? null,
  )
  const wallThickness = useEditor((state) => state.plan.wallThickness)
  const viewport = useEditor((state) => state.viewport)
  const setRoomEdgeLength = useEditor((state) => state.setRoomEdgeLength)
  const editing = useEdgeEditing()

  // What is locked has no handles: there is nothing to drag or type.
  if (!room || isLockedSelection) return null
  const locale = getLocale()

  return (
    <div
      ref={editing.rootRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {roomEdgeLabels(room, wallThickness, viewport).map((label, index) => {
        const key = `${room.id}/${label.pointId}`
        const text = formatLength(label.lengthMm, { unit: 'cm', locale })
        return (
          <div
            key={key}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: label.x, top: label.y }}
          >
            {editing.editingKey === key ? (
              <LengthInput
                initialText={text}
                onClose={(keepFocus) => editing.close(key, keepFocus)}
                onSubmit={(lengthMm) =>
                  setRoomEdgeLength(room.id, label.pointId, lengthMm)
                }
              />
            ) : (
              <DimensionButton
                roomId={room.id}
                pointId={label.pointId}
                edgeKey={key}
                name={m.editor_edit_length({
                  number: index + 1,
                  length: `${text} cm`,
                })}
                text={text}
                onOpen={() => editing.open(key)}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
