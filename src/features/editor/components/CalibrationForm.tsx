import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { PROMPT_WIDTH_PX } from './promptPosition'
import { useCalibrationForm } from './useCalibrationForm'

/** The form of the calibration prompt: the real length of the measured line, in centimetres. */
export function CalibrationForm({
  position,
}: {
  position: { left: number; top: number }
}) {
  const form = useCalibrationForm()
  const inputId = useId()
  const errorId = useId()

  return (
    <form
      aria-label={m.editor_calibrate_title()}
      className="bg-card absolute z-10 flex flex-col gap-2 rounded-xl border p-3 shadow-md"
      style={{ ...position, width: PROMPT_WIDTH_PX }}
      onSubmit={(event) => {
        event.preventDefault()
        form.submit()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          // Handled here: Escape must not also leave the tool.
          event.preventDefault()
          form.cancel()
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
          value={form.text}
          aria-invalid={form.isInvalid}
          aria-describedby={form.isInvalid ? errorId : undefined}
          className="border-input focus-visible:ring-ring aria-invalid:border-destructive h-8 w-full min-w-0 rounded-md border px-2 text-sm tabular-nums outline-none focus-visible:ring-2"
          onChange={(event) => form.type(event.currentTarget.value)}
        />
        <span className="text-muted-foreground text-sm">cm</span>
      </div>
      {form.isInvalid && (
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
          onClick={form.cancel}
        >
          {m.editor_cancel()}
        </Button>
      </div>
    </form>
  )
}
