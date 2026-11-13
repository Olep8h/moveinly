import { useState } from 'react'
import { formatLength, parseLengthToMm } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { roomEdgeLabels } from '../canvas/roomView'
import { useEditor } from '../state/EditorStoreProvider'
import { MIN_ROOM_SIDE_MM } from '../state/editorStore'
import type { EdgeLabel } from '../canvas/roomView'

/**
 * Dimensions of the selected room as HTML controls over the canvas:
 * a button per wall that turns into an input for typing the exact length in centimetres.
 */
export function DimensionOverlay() {
  const room = useEditor(
    (state) =>
      state.plan.rooms.find(
        (candidate) => candidate.id === state.selectedRoomId,
      ) ?? null,
  )
  const wallThickness = useEditor((state) => state.plan.wallThickness)
  const viewport = useEditor((state) => state.viewport)
  const setRoomEdgeLength = useEditor((state) => state.setRoomEdgeLength)
  /** Which edge is being typed into, as "roomId/pointId". */
  const [editingKey, setEditingKey] = useState<string | null>(null)

  if (!room) return null
  const locale = getLocale()

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {roomEdgeLabels(room, wallThickness, viewport).map((label) => {
        const key = `${room.id}/${label.pointId}`
        const text = formatLength(label.lengthMm, { unit: 'cm', locale })
        return (
          <div
            key={key}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: label.x, top: label.y }}
          >
            {editingKey === key ? (
              <LengthInput
                initialText={text}
                onCancel={() => setEditingKey(null)}
                onCommit={(lengthMm) => {
                  setRoomEdgeLength(room.id, label.pointId, lengthMm)
                  setEditingKey(null)
                }}
              />
            ) : (
              <LengthButton
                label={label}
                text={text}
                onClick={() => setEditingKey(key)}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

function LengthButton(props: {
  label: EdgeLabel
  text: string
  onClick: () => void
}) {
  const withUnit = `${props.text} cm`
  return (
    <button
      type="button"
      data-testid="dimension-button"
      aria-label={m.editor_edit_length({ length: withUnit })}
      title={m.editor_edit_length({ length: withUnit })}
      className="bg-card text-primary hover:bg-secondary focus-visible:ring-ring rounded-sm border px-1.5 py-0.5 text-xs leading-none font-medium whitespace-nowrap tabular-nums outline-none focus-visible:ring-2"
      onClick={props.onClick}
    >
      {withUnit}
    </button>
  )
}

function LengthInput(props: {
  initialText: string
  onCommit: (lengthMm: number) => void
  onCancel: () => void
}) {
  const [text, setText] = useState(props.initialText)
  const [isInvalid, setIsInvalid] = useState(false)

  const parse = () => parseLengthToMm(text, 'cm', { min: MIN_ROOM_SIDE_MM })

  return (
    <span className="bg-card flex items-center gap-1 rounded-sm border px-1 py-0.5 shadow-sm">
      <input
        // The input replaces the button the user just activated.
        autoFocus
        type="text"
        inputMode="decimal"
        data-testid="dimension-input"
        aria-label={m.editor_length_input_label()}
        aria-invalid={isInvalid}
        value={text}
        className="focus-visible:ring-ring aria-invalid:ring-destructive w-14 rounded-xs text-right text-xs tabular-nums outline-none focus-visible:ring-2 aria-invalid:ring-2"
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => {
          setText(event.currentTarget.value)
          setIsInvalid(false)
        }}
        onKeyDown={(event) => {
          // Keep editor shortcuts (Delete, V, R...) from firing while typing.
          event.stopPropagation()
          if (event.key === 'Escape') {
            props.onCancel()
          } else if (event.key === 'Enter') {
            const lengthMm = parse()
            if (lengthMm === null) setIsInvalid(true)
            else props.onCommit(lengthMm)
          }
        }}
        onBlur={() => {
          const lengthMm = parse()
          if (lengthMm === null) props.onCancel()
          else props.onCommit(lengthMm)
        }}
      />
      <span className="text-muted-foreground text-xs">cm</span>
    </span>
  )
}
