import { useId, useState } from 'react'
import { Button } from '#/components/ui/button'
import { mmToPx, parseLengthToMm } from '#/domain'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'
import { MAX_EDGE_LENGTH_MM, MIN_EDGE_LENGTH_MM } from '../state/editorStore'
import type { FormEvent } from 'react'

/** Distance between the measured line and the prompt, in pixels. */
const PROMPT_OFFSET_PX = 16

/**
 * Asks for the real length of the line marked on the plan image, next to that line.
 * Shown once both ends are set.
 */
export function CalibrationPrompt() {
  const calibration = useEditor((state) => state.calibration)
  const viewport = useEditor((state) => state.viewport)
  const applyCalibration = useEditor((state) => state.applyCalibration)
  const clearDraft = useEditor((state) => state.clearDraft)
  const inputId = useId()
  const errorId = useId()
  const [text, setText] = useState('')
  const [isInvalid, setIsInvalid] = useState(false)

  if (!calibration?.a || !calibration.b) return null
  const a = mmToPx(calibration.a, viewport)
  const b = mmToPx(calibration.b, viewport)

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
    setText('')
    focusEditorCanvas()
  }

  const onCancel = () => {
    setText('')
    setIsInvalid(false)
    clearDraft()
    focusEditorCanvas()
  }

  return (
    <form
      className="bg-card absolute flex w-56 -translate-x-1/2 flex-col gap-2 rounded-xl border p-3 shadow-md"
      style={{
        left: (a.x + b.x) / 2,
        top: Math.max(a.y, b.y) + PROMPT_OFFSET_PX,
      }}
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
