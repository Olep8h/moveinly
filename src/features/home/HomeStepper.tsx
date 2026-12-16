import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { DemoHold } from './demo/demoHold'
import { HomeActions } from './HomeActions'
import { PlanReveal } from './reveal/PlanReveal'
import { StageCaption } from './StageCaption'
import { StageHeader } from './StageHeader'
import { OVERVIEW } from './stepper'
import { HOME_STEPS } from './steps'
import { useStageReveal } from './useStageReveal'
import { useStepper } from './useStepper'

const STAGE_ID = 'home-stage'

/**
 * The home page: the way through the product as one stage with six steps. It opens on the overview,
 * the plan that draws itself (H1, `PlanReveal`; owner 2026-12-05, variant A), with no step marked.
 * While the stage is on the screen the steps then play by themselves, once, to the last (owner,
 * 2026-12-16; Pause / Play beside "Next step"), until the visitor does anything in the demo: from
 * then on a step is picked with a click or a tap, the arrow keys on the list, or "Start with step
 * 1" / "Next step" on the stage. A step's picture comes in once (`animate-stage-in`, 350 ms); under
 * reduced motion nothing moves by itself. The reveal plays once per visit, for 4.1 s
 * (`revealMark.ts`). The same for everyone: it is prerendered; only the buttons under the steps
 * change in the browser, once it knows who is there (`HomeActions`).
 */
export function HomeStepper() {
  const reveal = useStageReveal()
  const stepper = useStepper(reveal.stageRef)
  const { step } = stepper
  const isOverview = step === OVERVIEW
  const Picture = isOverview
    ? PlanReveal
    : (HOME_STEPS[step] ?? HOME_STEPS[0]).Picture

  return (
    <main className="flex flex-1 flex-wrap content-start items-stretch gap-10 pt-8 pb-16">
      <section
        ref={reveal.stepsRef}
        className="flex min-w-0 flex-[1_1_340px] flex-col gap-6"
      >
        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.05]">
          {m.home_title()}
        </h1>
        <ol
          aria-label={m.home_steps_title()}
          className="flex flex-col gap-1"
          {...stepper.takeOverProps}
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
                  onClick={(event) => {
                    stepper.pick(index)
                    // A tap or a click (not Enter or Space, whose focus stays here): the stage
                    // comes into sight where it stands under the steps.
                    if (event.detail > 0) reveal.askReveal()
                  }}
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
          {/* In the overview no step shows its line: this holds its room (two lines of text-sm, less
              the list's gap), so the first pick never moves what is below (e2e, on a phone). */}
          {isOverview && (
            <li aria-hidden="true" className="h-[calc(2lh-4px)] text-sm" />
          )}
        </ol>
        <HomeActions />
      </section>

      <section
        ref={reveal.stageRef}
        id={STAGE_ID}
        aria-label={m.home_stage_label()}
        className="bg-card flex min-w-0 flex-[1.3_1_460px] scroll-my-4 flex-col gap-5 rounded-xl border p-4 sm:p-7"
        {...stepper.takeOverProps}
      >
        <StageHeader
          stageId={STAGE_ID}
          step={step}
          dwell={stepper.dwell}
          canToggle={stepper.canToggle}
          isPaused={stepper.isPaused}
          isHeld={stepper.isHeld}
          onToggle={stepper.toggle}
          onNext={stepper.next}
        />
        <StageCaption step={step} />
        {/* On a phone as tall as the overview for every step, so the page under it never moves. */}
        <div className="home-art flex flex-1 items-center justify-center max-sm:aspect-[568/470] sm:min-h-[420px]">
          <div
            // A new element for every step, so its picture comes in once when it is picked. The
            // overview plays its own reveal, and is as tall as the stage's room (420 px).
            key={step ?? 'overview'}
            data-stage-picture={isOverview ? undefined : ''}
            data-stage-overview={isOverview ? '' : undefined}
            className={cn(
              'w-full',
              isOverview
                ? 'aspect-[568/470] max-w-[507px]'
                : // On a phone a step's picture takes the stage's whole width, its "Your turn" line
                  // under it rather than inside a 3:2 box (mobile audit, finding 14).
                  'motion-safe:animate-stage-in aspect-[3/2] max-w-[560px] max-sm:aspect-auto',
            )}
          >
            <DemoHold value={stepper.isHeld}>
              <Picture />
            </DemoHold>
          </div>
        </div>
      </section>
    </main>
  )
}
