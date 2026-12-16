import { OVERVIEW } from './stepper'
import { HOME_STEPS } from './steps'
import type { Shown } from './stepper'

/**
 * What the step on the stage is, over its picture where the stage stands under the list (a phone, a
 * narrow window): the list that says it is off the screen then. In room for a title and two lines,
 * so the page never moves as the steps go by. Not read out: the list has the same words.
 */
export function StageCaption({ step }: { step: Shown }) {
  const shown = step === OVERVIEW ? null : HOME_STEPS[step]
  return (
    <div
      aria-hidden="true"
      data-stage-caption=""
      className="min-h-[calc(1lh+2*1.25rem)] lg:hidden"
    >
      {shown && (
        <>
          <p className="font-semibold">{shown.title()}</p>
          <p className="text-muted-foreground text-sm text-pretty">
            {shown.line()}
          </p>
        </>
      )}
    </div>
  )
}
