import * as React from 'react'
import { Tooltip as TooltipPrimitive } from 'radix-ui'
import { cn } from '#/lib/utils'

/**
 * Shares the delay between tooltips: once one is open, the next opens at once. A tooltip opens
 * on hover and on keyboard focus, and Escape closes it.
 */
function TooltipProvider({
  delayDuration = 300,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

function Tooltip(props: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

function TooltipTrigger(
  props: React.ComponentProps<typeof TooltipPrimitive.Trigger>,
) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

function TooltipContent({
  className,
  sideOffset = 4,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        className={cn(
          'z-50 flex w-fit items-center gap-2 rounded-md bg-foreground px-2 py-1 text-xs text-background shadow-md data-[state=closed]:animate-out data-[state=closed]:motion-exit data-[state=closed]:fade-out-0 data-[state=delayed-open]:animate-in data-[state=delayed-open]:motion-enter data-[state=delayed-open]:fade-in-0 data-[state=instant-open]:animate-in data-[state=instant-open]:motion-enter data-[state=instant-open]:fade-in-0',
          className,
        )}
        {...props}
      >
        {children}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

/** A key inside a tooltip, as the shortcuts dialog writes keys. */
function TooltipKey({ className, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="tooltip-key"
      className={cn(
        'rounded-sm border border-background/30 px-1 font-sans text-[0.6875rem] whitespace-nowrap',
        className,
      )}
      {...props}
    />
  )
}

export { Tooltip, TooltipContent, TooltipKey, TooltipProvider, TooltipTrigger }
