import { m } from '#/paraglide/messages'
import { useLengthInput } from './useLengthInput'

/** A small field for typing an exact length in centimetres, in place of the button that opened it. */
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
  const { text, isInvalid, type, markInvalid, submit } = useLengthInput(props)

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
          className="focus-visible:ring-ring aria-invalid:ring-destructive w-14 rounded-xs text-right text-xs tabular-nums pointer-coarse:w-16 outline-none focus-visible:ring-2 aria-invalid:ring-2"
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => type(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              // Handled here: Escape must not also clear the selection.
              event.preventDefault()
              props.onClose(true)
            } else if (event.key === 'Enter') {
              // Focus moves to the button during this key press; without this the same Enter would click it.
              event.preventDefault()
              if (submit()) props.onClose(true)
              else markInvalid()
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
