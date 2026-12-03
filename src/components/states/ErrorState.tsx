import { CircleAlert } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { ReactNode } from 'react'

/**
 * Data that could not come: one short, plain sentence (no technical text), announced to screen
 * readers, and "Try again" when trying again can help. `children` are other ways on.
 */
export function ErrorState(props: {
  message: string
  onRetry?: () => void
  /** Centred, for a page or a panel of its own; at the start of the line in a list. */
  align?: 'start' | 'center'
  className?: string
  children?: ReactNode
}) {
  const isCentred = props.align === 'center'
  return (
    <div
      className={cn(
        'flex flex-col gap-3',
        isCentred ? 'items-center text-center' : 'items-start',
        props.className,
      )}
    >
      <p
        role="alert"
        className="text-muted-foreground flex items-start gap-2 text-sm text-pretty"
      >
        <CircleAlert
          aria-hidden="true"
          className="text-destructive mt-0.5 size-4 shrink-0"
        />
        <span>{props.message}</span>
      </p>
      {(props.onRetry || props.children) && (
        <div className="flex flex-wrap gap-2">
          {props.onRetry && (
            <Button variant="secondary" size="sm" onClick={props.onRetry}>
              {m.states_try_again()}
            </Button>
          )}
          {props.children}
        </div>
      )}
    </div>
  )
}
