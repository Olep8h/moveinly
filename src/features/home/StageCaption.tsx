import { m } from '#/paraglide/messages'
import { OVERVIEW } from './stepper'
import { HOME_STEPS } from './steps'
import type { Shown } from './stepper'

/**
 * What is on the stage, a step or the overview, over its picture where the stage stands over the list (a phone, a
 * narrow window): the list that says it is off the screen then. From 640 px in room for a title and
 * two lines, so the page never moves as the steps go by; on a phone the stage keeps that room
 * (`stage-body`). Not read out: the list has the same words.
 */
export function StageCaption({ step }: { step: Shown }) {
  const shown =
    step === OVERVIEW
      ? { title: m.home_overview_title, line: m.home_overview_line }
      : HOME_STEPS[step]
  return (
    <div
      aria-hidden="true"
      data-stage-caption=""
      className="sm:min-h-[calc(1lh+2*1.25rem)] lg:hidden"
    >
      <p className="font-semibold">{shown.title()}</p>
      <p className="text-muted-foreground text-sm text-pretty">
        {shown.line()}
      </p>
    </div>
  )
}
