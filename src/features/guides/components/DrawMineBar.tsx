import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import type { ReactNode } from 'react'

/**
 * The phone's button at the bottom of the screen, its link the page's own; away while what one tries
 * on the page or the invitation to sign up is in view (never two buttons in a row). The last thing on
 * the page and sticky, so it never lies over the page's end.
 */
export function DrawMineBar(props: { isShown: boolean; children: ReactNode }) {
  return (
    <div
      data-testid="draw-mine-bar"
      className={cn(
        'bg-background sticky bottom-0 z-10 -mx-6 border-t px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[opacity,translate,visibility] duration-(--duration-base) sm:hidden',
        !props.isShown && 'invisible translate-y-full opacity-0',
      )}
    >
      <Button asChild size="lg" className="w-full">
        {props.children}
      </Button>
    </div>
  )
}
