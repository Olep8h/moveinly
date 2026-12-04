import { ArrowRight, RotateCcw } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { HomeActions } from './HomeActions'
import { HOME_STEPS } from './steps'
import { useStepper } from './useStepper'

const STAGE_ID = 'home-stage'

/**
 * The home page: the way through the product as one stage with six steps. Nothing moves on by
 * itself (owner, 2026-12-04; so WCAG 2.2.2 asks for no pause): a step is picked with a click or a
 * tap, the arrow keys on the list, or "Next step" on the stage, and its picture comes in once
 * (`animate-stage-in`, 350 ms; none under reduced motion). The same for everyone: it is prerendered;
 * only the buttons under the steps change in the browser, once it knows who is there (`HomeActions`).
 */
export function HomeStepper() {
  const stepper = useStepper(HOME_STEPS.length)
  const { step } = stepper
  const { Picture } = HOME_STEPS[step] ?? HOME_STEPS[0]
  const isLast = step === HOME_STEPS.length - 1

  return (
    <main className="flex flex-1 flex-wrap content-start items-stretch gap-10 pt-8 pb-16">
      <section className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.05]">
          {m.home_title()}
        </h1>
        <ol
          aria-label={m.home_steps_title()}
          className="flex flex-col gap-1"
          onKeyDown={stepper.onListKeyDown}
        >
          {HOME_STEPS.map(({ title, line }, index) => {
            const isOn = index === step
            return (
              <li key={index}>
                <button
                  type="button"
                  aria-current={isOn ? 'step' : undefined}
                  aria-controls={STAGE_ID}
                  onClick={() => stepper.pick(index)}
                  className={cn(
                    'focus-visible:ring-ring flex min-h-11 w-full items-start gap-3.5 rounded-xl border px-3.5 py-3 text-left transition-colors outline-none focus-visible:ring-2',
                    isOn
                      ? 'border-primary/35 bg-card'
                      : 'hover:bg-accent border-transparent',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-7 flex-none items-center justify-center rounded-full text-[13px] font-semibold tabular-nums',
                      isOn
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-foreground/6 text-muted-foreground',
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="flex flex-col gap-0.5 pt-0.5">
                    <span className="font-semibold">{title()}</span>
                    {/* Every line is there for a screen reader; only the active one is seen, in
                        room for two lines (the longest, in Czech, at 400 px), so a new step
                        never moves the page under the person. */}
                    <span
                      className={cn(
                        'text-muted-foreground text-sm text-pretty',
                        isOn ? 'min-h-[2lh]' : 'sr-only',
                      )}
                    >
                      {line()}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        <HomeActions />
      </section>

      <section
        id={STAGE_ID}
        aria-label={m.home_stage_label()}
        className="bg-card flex min-w-0 flex-[1.3_1_460px] flex-col gap-5 rounded-xl border p-4 sm:p-7"
      >
        {/* Where the steps stand, and the way on: the hint that there is more than one. */}
        <div className="flex min-h-8 items-center gap-3">
          <div
            aria-hidden="true"
            className="bg-foreground/6 h-1 flex-1 overflow-hidden rounded-full"
          >
            <div
              className="bg-primary h-1 origin-left motion-safe:transition-transform motion-safe:duration-(--duration-base)"
              style={{
                transform: `scaleX(${(step + 1) / HOME_STEPS.length})`,
              }}
            />
          </div>
          <p
            aria-live="polite"
            className="text-muted-foreground text-sm tabular-nums"
          >
            {m.home_step_counter({
              current: step + 1,
              total: HOME_STEPS.length,
            })}
          </p>
          <Button
            variant="outline"
            size="sm"
            aria-controls={STAGE_ID}
            onClick={stepper.next}
          >
            {isLast ? m.home_first_step() : m.home_next_step()}
            {isLast ? <RotateCcw /> : <ArrowRight />}
          </Button>
        </div>
        <div className="flex flex-1 items-center justify-center sm:min-h-[420px]">
          <div
            // A new element for every step, so its picture comes in once when it is picked.
            key={step}
            data-stage-picture
            className="motion-safe:animate-stage-in aspect-[3/2] w-full max-w-[560px]"
          >
            <Picture />
          </div>
        </div>
      </section>
    </main>
  )
}
