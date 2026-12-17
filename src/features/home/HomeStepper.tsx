import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { DemoHold } from './demo/demoHold'
import { HomeActions } from './HomeActions'
import { PlanReveal } from './reveal/PlanReveal'
import { StageCaption } from './StageCaption'
import { StageHeader } from './StageHeader'
import { OVERVIEW } from './stepper'
import { HOME_STEPS } from './steps'
import { useEarlyStep } from './useEarlyStep'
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
  useEarlyStep(stepper.pick, reveal.askReveal)
  const { step } = stepper
  const isOverview = step === OVERVIEW
  const Picture = isOverview
    ? PlanReveal
    : (HOME_STEPS[step] ?? HOME_STEPS[0]).Picture

  return (
    // One column (under 1024 px): the heading, the buttons, the stage, the list (owner,
    // 2026-12-16), so the steps play on a phone's first screen and the main button stays there. Two
    // columns: the list and the buttons beside the stage. The order in the page (heading, list,
    // buttons, stage) reads well in both; a browser that knows `reading-flow` goes by the eye's.
    <main className="flex flex-1 flex-col gap-5 pt-4 pb-16 [reading-flow:flex-visual] sm:gap-8 sm:pt-8 lg:flex-row lg:items-stretch lg:gap-10">
      <section className="contents lg:flex lg:min-w-0 lg:flex-[1_1_340px] lg:flex-col lg:gap-6">
        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.05]">
          {m.home_title()}
        </h1>
        <ol
          ref={reveal.stepsRef}
          aria-label={m.home_steps_title()}
          className="flex flex-col gap-1 max-lg:order-3"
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
                  data-early-step={index}
                  onClick={(event) => {
                    stepper.pick(index)
                    // A tap or a click (not Enter or Space, whose focus stays here): the stage
                    // comes into sight where it stands over the steps.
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
        <div className="max-lg:order-1">
          <HomeActions />
        </div>
      </section>

      <section
        ref={reveal.stageRef}
        id={STAGE_ID}
        aria-label={m.home_stage_label()}
        className="bg-card flex min-w-0 scroll-my-4 flex-col gap-3 rounded-xl border p-4 max-lg:order-2 sm:gap-5 sm:p-7 lg:flex-[1.3_1_460px]"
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
        {/* On a phone the caption and the picture share one height for every step (`stage-body`), so
            the page under it never moves, and a short caption leaves no empty line over the plan. */}
        <div className="stage-frame flex flex-1 flex-col">
          <div className="stage-body flex flex-1 flex-col gap-3 sm:gap-5">
            <StageCaption step={step} />
            <div
              className={cn(
                'home-art flex flex-1 items-center justify-center sm:min-h-[420px]',
                isOverview && 'max-sm:items-start',
              )}
            >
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
          </div>
        </div>
      </section>
    </main>
  )
}
