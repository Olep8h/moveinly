import { cn } from '#/lib/utils'

/** What every cell of the funnel's tables has. */
export const FUNNEL_CELL = 'border-b border-border px-2 py-2 tabular-nums'

/** A number of the funnel; a zero steps back. */
export function CountCell(props: { count: number; className?: string }) {
  return (
    <td
      className={cn(
        FUNNEL_CELL,
        'text-right',
        props.count === 0 && 'text-muted-foreground',
        props.className,
      )}
    >
      {props.count}
    </td>
  )
}
