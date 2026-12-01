import { useEffect, useId, useRef, useState } from 'react'
import { formatLength, parseLengthToMm } from '#/domain'
import { Label } from '#/components/ui/label'
import { getLocale } from '#/paraglide/runtime'

/** A plain decimal number of degrees, with a point or a comma; null for anything else. */
function parseAngle(text: string): number | null {
  const trimmed = text.trim()
  return /^-?\d+(?:[.,]\d+)?$/.test(trimmed)
    ? Number(trimmed.replace(',', '.'))
    : null
}

/**
 * A labelled field for one dimension, typed in centimetres and stored in millimetres.
 * The value is applied on Enter or when the field is left; a value that cannot be applied is flagged.
 */
export function LengthField(props: {
  label: string
  valueMm: number
  /** Smallest value the field accepts, in millimetres. */
  minMm?: number
  /** "angle" makes this a field for degrees instead of centimetres; `valueMm` and `onCommit` then carry degrees. */
  kind?: 'length' | 'angle'
  invalidText: string
  testId?: string
  /** The value is shown but cannot be changed (the thing is locked). */
  disabled?: boolean
  /** Why the value is as it is, or cannot be changed: read with the field and shown as its tooltip. */
  hint?: string
  /** Applies the value; false when it is out of range or does not fit. */
  onCommit: (valueMm: number) => boolean
}) {
  const inputId = useId()
  const errorId = useId()
  const hintId = useId()
  const isAngle = props.kind === 'angle'
  const currentText = isAngle
    ? String(Math.round(props.valueMm * 10) / 10)
    : formatLength(props.valueMm, { unit: 'cm', locale: getLocale() })
  const [text, setText] = useState(currentText)
  const [isInvalid, setIsInvalid] = useState(false)
  // When the value changes on the plan (a drag, another field), show the new one.
  const [shownMm, setShownMm] = useState(props.valueMm)
  if (shownMm !== props.valueMm) {
    setShownMm(props.valueMm)
    setText(currentText)
    setIsInvalid(false)
  }

  /** Applies the typed value. Returns false when it was refused. */
  const apply = (): boolean => {
    if (props.disabled || text === currentText) return true
    const valueMm = isAngle
      ? parseAngle(text)
      : parseLengthToMm(text, 'cm', { min: props.minMm ?? 1 })
    return valueMm !== null && props.onCommit(valueMm)
  }

  const commit = () => {
    const isApplied = apply()
    setIsInvalid(!isApplied)
    // Show the value as stored (360 degrees is stored as 0), also when the number did not change.
    if (isApplied) setShownMm(Number.NaN)
  }

  // The field can disappear with a value still being typed (the user clicked something else
  // on the plan): that value belongs to the thing this field was showing, so apply it on the way out.
  const applyRef = useRef(apply)
  useEffect(() => {
    applyRef.current = apply
  })
  useEffect(() => () => void applyRef.current(), [])

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={inputId} className="text-xs font-normal">
          {props.label}
        </Label>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          data-testid={props.testId}
          value={text}
          readOnly={props.disabled}
          aria-invalid={isInvalid}
          aria-describedby={
            [isInvalid ? errorId : null, props.hint ? hintId : null]
              .filter((id) => id !== null)
              .join(' ') || undefined
          }
          title={props.hint}
          className="border-input focus-visible:ring-ring aria-invalid:border-destructive read-only:text-muted-foreground read-only:bg-muted h-7 w-16 rounded-md border px-1.5 text-right text-xs tabular-nums outline-none focus-visible:ring-2"
          onChange={(event) => {
            setText(event.currentTarget.value)
            setIsInvalid(false)
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit()
          }}
        />
      </div>
      {props.hint && (
        <span id={hintId} className="sr-only">
          {props.hint}
        </span>
      )}
      {isInvalid && (
        <p id={errorId} role="alert" className="text-destructive text-xs">
          {props.invalidText}
        </p>
      )}
    </div>
  )
}
