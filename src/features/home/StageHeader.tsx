import { ArrowRight, RotateCcw } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { StepProgress } from './autoplay/StepProgress'
import { StepperToggle } from './autoplay/StepperToggle'
import { OVERVIEW } from './stepper'
import type { Shown } from './stepper'

const NEXT_LABELS = [m.home_start_steps, m.home_next_step, m.home_first_step]

/**
 * Over the stage's picture: where the steps stand, Pause / Play while they play by themselves, and
 * the way on by hand ("Next step"). On a phone the bars take a line of their own, and the
 * line under them keeps the height of Pause once that has gone.
 */
export function StageHeader(props: {
  stageId: string
  step: Shown
  dwell: readonly number[]
  canToggle: boolean
  isPaused: boolean
  isHeld: boolean
  onToggle: () => void
  onNext: () => void
}) {
  const { step, dwell, canToggle } = props
  const nextRef = useRef<HTMLButtonElement>(null)
  const isOverview = step === OVERVIEW
  const isLast = step === dwell.length - 1
  const label = isOverview
    ? m.home_start_steps
    : isLast
      ? m.home_first_step
      : m.home_next_step
  return (
    <div className="flex min-h-8 items-center gap-3 max-sm:flex-wrap max-sm:gap-y-2">
      <StepProgress
        step={step ?? -1}
        dwell={dwell}
        isPlaying={canToggle}
        isHeld={props.isHeld}
      />
      <p
        // Read out when the visitor changes the step, not every few seconds while they play.
        aria-live={canToggle ? 'off' : 'polite'}
        className="text-muted-foreground text-sm tabular-nums max-sm:min-h-11 max-sm:flex-1 max-sm:content-center"
      >
        {isOverview
          ? m.home_overview_counter()
          : m.home_step_counter({ current: step + 1, total: dwell.length })}
      </p>
      {canToggle && (
        <StepperToggle
          isPaused={props.isPaused}
          onToggle={props.onToggle}
          giveFocus={() => nextRef.current?.focus({ preventScroll: true })}
        />
      )}
      <Button
        ref={nextRef}
        variant="outline"
        size="sm"
        aria-controls={props.stageId}
        data-early-step={isOverview ? 0 : undefined}
        onClick={props.onNext}
      >
        {/* Every label there can be, one over the other: the button keeps one width, so neither it
            nor Pause moves as the steps go by. Only the shown one is read out. */}
        <span className="grid">
          {NEXT_LABELS.map((text) => (
            <span
              key={text()}
              className={cn(
                'col-start-1 row-start-1',
                text !== label && 'invisible',
              )}
            >
              {text()}
            </span>
          ))}
        </span>
        {isLast ? <RotateCcw /> : <ArrowRight />}
      </Button>
    </div>
  )
}
