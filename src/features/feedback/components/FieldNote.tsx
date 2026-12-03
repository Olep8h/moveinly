import { cn } from '#/lib/utils'

/**
 * The line under a field: its error when there is one, else its hint (or nothing). Always the
 * same element, so the field's `aria-describedby` never points at nothing that was there.
 */
export function FieldNote(props: {
  id: string
  error: string | null
  hint?: string
  className?: string
}) {
  const text = props.error ?? props.hint
  if (text === undefined) return null
  return (
    <p
      id={props.id}
      className={cn(
        'text-xs text-pretty',
        props.error === null ? 'text-muted-foreground' : 'text-destructive',
        props.className,
      )}
    >
      {text}
    </p>
  )
}
