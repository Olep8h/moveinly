import { useEffect, useRef, useState } from 'react'
import { formatLength, parseLengthToMm } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { roomEdgeLabels } from '../canvas/roomView'
import { pickGridSteps } from '../canvas/grid'
import { useEditor } from '../state/EditorStoreProvider'
import { MAX_EDGE_LENGTH_MM, MIN_EDGE_LENGTH_MM } from '../state/editorStore'

const ARROWS: Record<string, [number, number] | undefined> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/**
 * Dimensions of the selected room as HTML controls over the canvas:
 * a button per wall that turns into an input for typing the exact length in centimetres.
 * With the focus on a button, the arrow keys move that wall.
 */
export function DimensionOverlay() {
  const rootRef = useRef<HTMLDivElement>(null)
  const room = useEditor(
    (state) =>
      state.plan.rooms.find(
        (candidate) => candidate.id === state.selectedRoomId,
      ) ?? null,
  )
  const wallThickness = useEditor((state) => state.plan.wallThickness)
  const viewport = useEditor((state) => state.viewport)
  const setRoomEdgeLength = useEditor((state) => state.setRoomEdgeLength)
  const moveRoomEdge = useEditor((state) => state.moveRoomEdge)
  /** Which edge is being typed into, as "roomId/pointId". */
  const [editingKey, setEditingKey] = useState<string | null>(null)
  /** The edge whose input has just closed: its button gets the focus back. */
  const [returnFocusKey, setReturnFocusKey] = useState<string | null>(null)

  useEffect(() => {
    if (returnFocusKey === null) return
    rootRef.current
      ?.querySelector<HTMLElement>(
        `[data-edge-key="${CSS.escape(returnFocusKey)}"]`,
      )
      ?.focus()
    setReturnFocusKey(null)
  }, [returnFocusKey])

  if (!room) return null
  const locale = getLocale()

  const closeInput = (key: string, keepFocus: boolean) => {
    setEditingKey(null)
    if (keepFocus) setReturnFocusKey(key)
  }

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {roomEdgeLabels(room, wallThickness, viewport).map((label, index) => {
        const key = `${room.id}/${label.pointId}`
        const text = formatLength(label.lengthMm, { unit: 'cm', locale })
        const name = m.editor_edit_length({
          number: index + 1,
          length: `${text} cm`,
        })
        return (
          <div
            key={key}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: label.x, top: label.y }}
          >
            {editingKey === key ? (
              <LengthInput
                initialText={text}
                onClose={(keepFocus) => closeInput(key, keepFocus)}
                onSubmit={(lengthMm) =>
                  setRoomEdgeLength(room.id, label.pointId, lengthMm)
                }
              />
            ) : (
              <button
                type="button"
                data-testid="dimension-button"
                data-edge-key={key}
                aria-label={name}
                title={name}
                className="bg-card text-primary hover:bg-secondary focus-visible:ring-ring rounded-sm border px-1.5 py-0.5 text-xs leading-none font-medium whitespace-nowrap tabular-nums outline-none focus-visible:ring-2"
                onClick={() => setEditingKey(key)}
                onKeyDown={(event) => {
                  if (event.ctrlKey || event.metaKey || event.altKey) return
                  const arrow = ARROWS[event.key]
                  if (!arrow) return
                  // The arrow that points across the wall moves it, and the walls of the
                  // neighbouring rooms that face it; an arrow along the wall does nothing.
                  const step =
                    pickGridSteps(viewport.scale).minor *
                    (event.shiftKey ? 10 : 1)
                  moveRoomEdge(room.id, label.pointId, {
                    x: arrow[0] * step,
                    y: arrow[1] * step,
                  })
                  // Handled here: the editor-wide arrows must not also move the room.
                  event.preventDefault()
                  event.stopPropagation()
                }}
              >
                {text} cm
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function LengthInput(props: {
  initialText: string
  /** Smallest accepted length; the shortest room edge by default. */
  minMm?: number
  /** Shown when the length is refused. */
  invalidText?: string
  /** Applies the length; false when the room cannot take it. */
  onSubmit: (lengthMm: number) => boolean
  /** `keepFocus` is true when the user closed the input from the keyboard. */
  onClose: (keepFocus: boolean) => void
}) {
  const [text, setText] = useState(props.initialText)
  const [isInvalid, setIsInvalid] = useState(false)

  /** Returns true when the typed length was applied. */
  const submit = (): boolean => {
    const lengthMm = parseLengthToMm(text, 'cm', {
      min: props.minMm ?? MIN_EDGE_LENGTH_MM,
    })
    return (
      lengthMm !== null &&
      lengthMm <= MAX_EDGE_LENGTH_MM &&
      props.onSubmit(lengthMm)
    )
  }

  return (
    <span className="relative flex flex-col items-center">
      <span className="bg-card flex items-center gap-1 rounded-sm border px-1 py-0.5 shadow-sm">
        <input
          // The input replaces the button the user just activated.
          autoFocus
          type="text"
          inputMode="decimal"
          data-testid="dimension-input"
          aria-label={m.editor_length_input_label()}
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? 'length-input-error' : undefined}
          value={text}
          className="focus-visible:ring-ring aria-invalid:ring-destructive w-14 rounded-xs text-right text-xs tabular-nums outline-none focus-visible:ring-2 aria-invalid:ring-2"
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            setText(event.currentTarget.value)
            setIsInvalid(false)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              // Handled here: Escape must not also clear the selection.
              event.preventDefault()
              props.onClose(true)
            } else if (event.key === 'Enter') {
              // Focus moves to the button during this key press; without this the same Enter would click it.
              event.preventDefault()
              if (submit()) props.onClose(true)
              else setIsInvalid(true)
            }
          }}
          onBlur={() => {
            // Leaving the field applies a valid length and drops an invalid one.
            submit()
            props.onClose(false)
          }}
        />
        <span className="text-muted-foreground text-xs">cm</span>
      </span>
      {isInvalid && (
        <span
          id="length-input-error"
          role="alert"
          className="bg-card text-destructive absolute top-full mt-1 w-48 rounded-sm border px-2 py-1 text-xs shadow-sm"
        >
          {props.invalidText ?? m.editor_length_invalid()}
        </span>
      )}
    </span>
  )
}
