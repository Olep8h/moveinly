import { useId, useState } from 'react'
import { Button } from '#/components/ui/button'
import { mmToPx, parseLengthToMm } from '#/domain'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'
import { MAX_EDGE_LENGTH_MM, MIN_EDGE_LENGTH_MM } from '../state/editorStore'
import type { FormEvent } from 'react'
import type { Point } from '#/domain'
import type { CanvasSize } from '../state/editorStore'

const PROMPT_WIDTH_PX = 224
/** Enough for the label, the input, an error line and the buttons. */
const PROMPT_HEIGHT_PX = 176
/** Distance between the measured line and the prompt, and from the prompt to the workspace edge. */
const GAP_PX = 16
/** Room taken by the side panels on the right (their width plus margins). */
const SIDE_PANELS_PX = 256

/**
 * Where the prompt goes: under the measured line, centred on it; above the line when there is
 * no room below; always inside the workspace and clear of the side panels.
 */
function promptPosition(
  a: Point,
  b: Point,
  size: CanvasSize | null,
): { left: number; top: number } {
  const centreX = (a.x + b.x) / 2
  const below = Math.max(a.y, b.y) + GAP_PX
  if (!size) return { left: centreX - PROMPT_WIDTH_PX / 2, top: below }

  const maxLeft = Math.max(
    GAP_PX,
    size.width - SIDE_PANELS_PX - PROMPT_WIDTH_PX,
  )
  const left = Math.min(
    maxLeft,
    Math.max(GAP_PX, centreX - PROMPT_WIDTH_PX / 2),
  )
  const fitsBelow = below + PROMPT_HEIGHT_PX <= size.height - GAP_PX
  const above = Math.min(a.y, b.y) - GAP_PX - PROMPT_HEIGHT_PX
  const top = fitsBelow ? below : Math.max(GAP_PX, above)
  return { left, top }
}

/** Asks for the real length of the line marked on the plan image. Shown once both ends are set. */
export function CalibrationPrompt() {
  const calibration = useEditor((state) => state.calibration)
  const viewport = useEditor((state) => state.viewport)
  const canvasSize = useEditor((state) => state.canvasSize)

  if (!calibration?.a || !calibration.b) return null
  const position = promptPosition(
    mmToPx(calibration.a, viewport),
    mmToPx(calibration.b, viewport),
    canvasSize,
  )
  // Mounted per measurement, so text and errors from the previous one do not linger.
  return <LengthForm position={position} />
}

function LengthForm({ position }: { position: { left: number; top: number } }) {
  const applyCalibration = useEditor((state) => state.applyCalibration)
  const clearDraft = useEditor((state) => state.clearDraft)
  const inputId = useId()
  const errorId = useId()
  const [text, setText] = useState('')
  const [isInvalid, setIsInvalid] = useState(false)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const lengthMm = parseLengthToMm(text, 'cm', { min: MIN_EDGE_LENGTH_MM })
    if (
      lengthMm === null ||
      lengthMm > MAX_EDGE_LENGTH_MM ||
      !applyCalibration(lengthMm)
    ) {
      setIsInvalid(true)
      return
    }
    focusEditorCanvas()
  }

  const onCancel = () => {
    clearDraft()
    focusEditorCanvas()
  }

  return (
    <form
      aria-label={m.editor_calibrate_title()}
      className="bg-card absolute z-10 flex flex-col gap-2 rounded-xl border p-3 shadow-md"
      style={{ ...position, width: PROMPT_WIDTH_PX }}
      onSubmit={onSubmit}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          // Handled here: Escape must not also leave the tool.
          event.preventDefault()
          onCancel()
        }
      }}
    >
      <label htmlFor={inputId} className="text-xs font-medium">
        {m.editor_calibrate_length_label()}
      </label>
      <div className="flex items-center gap-1.5">
        <input
          id={inputId}
          // The prompt appears as the result of the user's second click on the plan.
          autoFocus
          type="text"
          inputMode="decimal"
          value={text}
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? errorId : undefined}
          className="border-input focus-visible:ring-ring aria-invalid:border-destructive h-8 w-full min-w-0 rounded-md border px-2 text-sm tabular-nums outline-none focus-visible:ring-2"
          onChange={(event) => {
            setText(event.currentTarget.value)
            setIsInvalid(false)
          }}
        />
        <span className="text-muted-foreground text-sm">cm</span>
      </div>
      {isInvalid && (
        <p id={errorId} role="alert" className="text-destructive text-xs">
          {m.editor_calibrate_invalid()}
        </p>
      )}
      <div className="flex gap-1.5">
        <Button type="submit" size="sm" className="flex-1">
          {m.editor_calibrate_apply()}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="flex-1"
          onClick={onCancel}
        >
          {m.editor_cancel()}
        </Button>
      </div>
    </form>
  )
}
