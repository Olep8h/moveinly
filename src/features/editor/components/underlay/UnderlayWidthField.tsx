import { useId } from 'react'
import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'
import { useUnderlayWidth } from './useUnderlayWidth'

/**
 * The real width of the image as shown on the plan (only the part shown when it is cut down),
 * editable. Typing it sets the scale: a way to calibrate without marking points, and the only one
 * that works from the keyboard.
 */
export function UnderlayWidthField({ widthMm }: { widthMm: number }) {
  const inputId = useId()
  const errorId = useId()
  const { text, isInvalid, type, commit } = useUnderlayWidth(widthMm)

  return (
    <div className="mt-1.5 flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={inputId} className="text-xs font-normal">
          {m.editor_underlay_width_label()}
        </Label>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          data-testid="underlay-width"
          value={text}
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? errorId : undefined}
          className="border-input focus-visible:ring-ring aria-invalid:border-destructive h-7 w-16 rounded-md border px-1.5 text-right text-xs tabular-nums outline-none focus-visible:ring-2"
          onChange={(event) => type(event.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit()
          }}
        />
      </div>
      {isInvalid && (
        <p id={errorId} role="alert" className="text-destructive text-xs">
          {m.editor_underlay_width_invalid()}
        </p>
      )}
    </div>
  )
}
