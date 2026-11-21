import { useId } from 'react'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'

/** A labelled text field of the product form, with the reason it was refused under it. */
export function TextField(props: {
  label: string
  value: string
  onChange: (value: string) => void
  /** Shown when the value cannot be understood. */
  error?: string | false
  testId?: string
  inputMode?: 'text' | 'decimal' | 'url'
  maxLength?: number
  placeholder?: string
  className?: string
  /** The id of a text elsewhere that says why the value was refused. */
  invalidBy?: string
  autoFocus?: boolean
}) {
  const inputId = useId()
  const errorId = useId()
  const hasError = Boolean(props.error)
  return (
    <div className={`flex flex-col gap-1.5 ${props.className ?? ''}`}>
      <Label htmlFor={inputId}>{props.label}</Label>
      <Input
        id={inputId}
        type={props.inputMode === 'url' ? 'url' : 'text'}
        inputMode={props.inputMode}
        data-testid={props.testId}
        value={props.value}
        maxLength={props.maxLength}
        placeholder={props.placeholder}
        // The form opens in a dialog the user asked for: the first field is where typing starts.
        autoFocus={props.autoFocus}
        aria-invalid={hasError || props.invalidBy !== undefined}
        aria-describedby={hasError ? errorId : props.invalidBy}
        onChange={(event) => props.onChange(event.currentTarget.value)}
      />
      {hasError && (
        <p id={errorId} className="text-destructive text-xs">
          {props.error}
        </p>
      )}
    </div>
  )
}
