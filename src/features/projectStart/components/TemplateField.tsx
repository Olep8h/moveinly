import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import type { Ref } from 'react'

/** A number of the form with its unit, a line that explains it, and what is wrong with it. */
export function TemplateField(props: {
  id: string
  label: string
  unit: string
  value: string
  hint: string
  error: string | null
  inputRef: Ref<HTMLInputElement>
  isRequired?: boolean
  onChange: (text: string) => void
}) {
  const noteId = `${props.id}-note`
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={props.id}>{props.label}</Label>
      <div className="relative">
        <Input
          ref={props.inputRef}
          id={props.id}
          inputMode="decimal"
          autoComplete="off"
          required={props.isRequired}
          value={props.value}
          maxLength={10}
          aria-invalid={props.error !== null || undefined}
          aria-describedby={noteId}
          onChange={(event) => props.onChange(event.currentTarget.value)}
          className="pr-10 tabular-nums"
        />
        <span
          aria-hidden="true"
          className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm"
        >
          {props.unit}
        </span>
      </div>
      <p
        id={noteId}
        role={props.error === null ? undefined : 'alert'}
        className={
          props.error === null
            ? 'text-muted-foreground text-sm text-pretty'
            : 'text-destructive text-sm text-pretty'
        }
      >
        {props.error ?? props.hint}
      </p>
    </div>
  )
}
