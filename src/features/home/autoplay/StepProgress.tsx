import { cn } from '#/lib/utils'
import type { CSSProperties } from 'react'

/**
 * Where the steps stand: a bar per step, full up to the one shown. While the steps play by
 * themselves the shown one's bar fills over the time it has left (CSS, held with the player).
 */
export function StepProgress(props: {
  /** The shown step, or -1 in the overview. */
  step: number
  /** How long each step stands, ms. */
  dwell: readonly number[]
  /** The steps play by themselves (also while held): the shown one's bar is filling. */
  isPlaying: boolean
  isHeld: boolean
}) {
  const { step, dwell, isPlaying, isHeld } = props
  return (
    <div aria-hidden="true" className="flex flex-1 gap-1.5 max-sm:basis-full">
      {dwell.map((ms, index) => {
        const isFilling = isPlaying && index === step
        return (
          <div
            key={index}
            className="bg-foreground/8 h-1 flex-1 overflow-hidden rounded-full"
          >
            <div
              data-step-bar={isFilling ? 'filling' : undefined}
              className={cn(
                'bg-primary h-1 origin-left',
                index > step && 'scale-x-0',
                isFilling && 'motion-safe:animate-step-fill',
              )}
              style={
                isFilling
                  ? ({
                      '--step-fill': `${ms}ms`,
                      animationPlayState: isHeld ? 'paused' : 'running',
                    } as CSSProperties)
                  : undefined
              }
            />
          </div>
        )
      })}
    </div>
  )
}
