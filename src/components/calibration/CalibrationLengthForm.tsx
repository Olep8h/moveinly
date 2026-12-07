import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { CSSProperties, ReactNode } from 'react'

/**
 * The real length of a marked line, in centimetres, with "Apply" (and "Cancel" when there is one):
 * the editor's "Set scale" and the check step of "Plan from a picture" ask it the same way.
 */
export function CalibrationLengthForm(props: {
  text: string
  isInvalid: boolean
  onType: (text: string) => void
  onSubmit: () => void
  onCancel?: () => void
  /** Focus the field when it appears: only as the result of the person's own click. */
  autoFocus?: boolean
  /** Text under the field (a hint). */
  children?: ReactNode
  className?: string
  style?: CSSProperties
}) {
  const inputId = useId()
  const errorId = useId()
  return (
    <form
      aria-label={m.editor_calibrate_title()}
      className={cn('flex flex-col gap-2', props.className)}
      style={props.style}
      onSubmit={(event) => {
        event.preventDefault()
        props.onSubmit()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && props.onCancel) {
          // Handled here: Escape must not also leave the tool.
          event.preventDefault()
          props.onCancel()
        }
      }}
    >
      <label htmlFor={inputId} className="text-xs font-medium">
        {m.editor_calibrate_length_label()}
      </label>
      <div className="flex items-center gap-1.5">
        <input
          id={inputId}
          autoFocus={props.autoFocus}
          type="text"
          inputMode="decimal"
          value={props.text}
          aria-invalid={props.isInvalid}
          aria-describedby={props.isInvalid ? errorId : undefined}
          className="border-input focus-visible:ring-ring aria-invalid:border-destructive h-8 w-full min-w-0 rounded-md border px-2 text-sm tabular-nums outline-none focus-visible:ring-2"
          onChange={(event) => props.onType(event.currentTarget.value)}
        />
        <span className="text-muted-foreground text-sm">cm</span>
      </div>
      {props.isInvalid && (
        <p id={errorId} role="alert" className="text-destructive text-xs">
          {m.editor_calibrate_invalid()}
        </p>
      )}
      {props.children}
      <div className="flex gap-1.5">
        <Button type="submit" size="sm" className="flex-1">
          {m.editor_calibrate_apply()}
        </Button>
        {props.onCancel && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="flex-1"
            onClick={props.onCancel}
          >
            {m.editor_cancel()}
          </Button>
        )}
      </div>
    </form>
  )
}
