import { ChevronDown } from 'lucide-react'
import type * as React from 'react'
import { cn } from '#/lib/utils'

/**
 * Every drop-down list of the app (owner, 2026-12-04): the browser's own `<select>`, so the
 * keyboard, type-to-find and a phone's picker are the platform's, drawn like `Input` (border,
 * focus ring, invalid state, dark theme) with our own chevron 12 px from the right edge; the text
 * stops before it. `className` is for the box (width, flex); `selectClassName` only to match a
 * neighbouring field's height or background. A test keeps every `<select>` of the app on it.
 */
export function NativeSelect({
  className,
  selectClassName,
  density = 'default',
  ...props
}: Omit<React.ComponentProps<'select'>, 'size'> & {
  selectClassName?: string
  /** `compact`: the editor's panel, beside its small controls. */
  density?: 'default' | 'compact'
}) {
  const isCompact = density === 'compact'
  return (
    <div
      data-slot="native-select-wrapper"
      className={cn('relative min-w-0', className)}
    >
      <select
        data-slot="native-select"
        className={cn(
          'border-input w-full min-w-0 cursor-pointer appearance-none rounded-md border bg-transparent shadow-xs transition-[color,box-shadow] outline-none disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:[&>option]:bg-popover',
          'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
          'aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
          isCompact
            ? 'h-7 pr-8 pl-2 text-xs'
            : 'h-9 pr-9 pl-3 text-base md:pointer-fine:text-sm',
          selectClassName,
        )}
        {...props}
      />
      <ChevronDown
        aria-hidden="true"
        className={cn(
          'text-muted-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2',
          isCompact ? 'size-3.5' : 'size-4',
        )}
      />
    </div>
  )
}
