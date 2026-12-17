import { ChevronDown } from 'lucide-react'
import { cn } from '#/lib/utils'
import type { ReactNode } from 'react'

/**
 * Text folded under a line that opens it: the browser's own `<details>`, so it needs no script, works
 * with the keyboard and a screen reader, and what is folded stays in the HTML, where search engines
 * and "find in page" read it. `row` is a line of a list (a question), `inline` a small button under
 * something. No heading goes inside `summary`: screen readers take it for a button.
 */
export function Disclosure(props: {
  label: ReactNode
  look?: 'row' | 'inline'
  className?: string
  children: ReactNode
}) {
  const isRow = props.look !== 'inline'
  return (
    <details className={cn('disclosure group/fold', props.className)}>
      <summary
        className={cn(
          'focus-visible:ring-ring flex cursor-pointer list-none items-center gap-2 rounded-md outline-none select-none focus-visible:ring-2 max-sm:scroll-mb-24 [&::-webkit-details-marker]:hidden',
          isRow
            ? 'min-h-12 justify-between py-3 font-semibold'
            : 'text-primary min-h-11 w-fit py-2 text-[15px] font-medium',
        )}
      >
        <span className="min-w-0">{props.label}</span>
        <ChevronDown
          aria-hidden="true"
          className="text-muted-foreground size-4 shrink-0 transition-transform duration-(--duration-base) group-open/fold:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className={cn('flex flex-col gap-4', isRow ? 'pb-4' : 'pt-2')}>
        {props.children}
      </div>
    </details>
  )
}
