import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { HOME_STEPS } from './steps'
import { StepperToggle } from './StepperToggle'
import { useStepper } from './useStepper'

const STAGE_ID = 'home-stage'

/**
 * The home page: the way through the product as one stage with six steps. It moves on by itself
 * (every 4 s, the bar shows when) until the person picks a step or presses Pause, and waits while
 * the pointer or the focus is on the stage or the list. The same for everyone: it is prerendered,
 * and nothing here reads the session.
 */
export function HomeStepper() {
  const stepper = useStepper(HOME_STEPS.length)
  const { step, isAdvancing } = stepper
  const { Picture } = HOME_STEPS[step] ?? HOME_STEPS[0]

  return (
    <main className="flex flex-1 flex-wrap content-start items-stretch gap-10 pt-8 pb-16">
      <section className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.05]">
          {m.home_title()}
        </h1>
        <ol
          aria-label={m.home_steps_title()}
          className="flex flex-col gap-1"
          {...stepper.holdProps}
        >
          {HOME_STEPS.map(({ title, line }, index) => {
            const isOn = index === step
            return (
              <li key={index}>
                <button
                  type="button"
                  aria-current={isOn ? 'step' : undefined}
                  aria-controls={STAGE_ID}
                  // Reaching the steps with the keyboard stops them moving under the focus.
                  onFocus={stepper.stop}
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
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg" className="h-12 px-5.5 text-base">
            <Link to="/style">{m.home_start_style()}</Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="text-foreground h-12 px-5.5 text-base"
          >
            <Link to="/account" search={{ next: '/projects' }}>
              {m.home_have_account()}
            </Link>
          </Button>
        </div>
      </section>

      <section
        id={STAGE_ID}
        aria-label={m.home_stage_label()}
        className="bg-card flex min-w-0 flex-[1.3_1_460px] flex-col gap-5 rounded-xl border p-4 sm:p-7"
      >
        {/* The bar and its Pause button are outside the part that holds the steps under the
            pointer, so Play pressed with the mouse plays at once. */}
        <div className="flex min-h-8 items-center gap-3">
          <div
            aria-hidden="true"
            className="bg-foreground/6 h-1 flex-1 overflow-hidden rounded-full"
          >
            <div
              // A new bar for every step, so it fills again from the start.
              key={isAdvancing ? step : 'still'}
              className={cn(
                'bg-primary h-1 origin-left',
                isAdvancing
                  ? 'motion-safe:animate-[stage-progress_4s_linear_both]'
                  : 'transition-transform duration-200',
              )}
              // Where the steps stand; while they move, the bar's own fill wins over it.
              style={{
                transform: `scaleX(${(step + 1) / HOME_STEPS.length})`,
              }}
            />
          </div>
          {stepper.canPause && (
            <StepperToggle
              isRunning={stepper.isRunning}
              onToggle={stepper.toggle}
            />
          )}
        </div>
        <div
          className="flex flex-1 items-center justify-center sm:min-h-[420px]"
          {...stepper.holdProps}
        >
          <div
            key={step}
            className="motion-safe:animate-stage-in aspect-[3/2] w-full max-w-[560px]"
          >
            <Picture />
          </div>
        </div>
      </section>
    </main>
  )
}
