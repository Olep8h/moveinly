import { buttonVariants } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { GETTING_STARTED_STEPS } from '#/features/projects/gettingStarted'
import {
  CONTINUE_LABEL,
  HOME_ACTION,
  HOME_SIGNED_IN_ROW,
} from './homeActionLabels'
import { SECOND_BUTTON_ATTRIBUTE } from './oneButtonMark'

/**
 * Never seen: the signed-in person's buttons with every "Continue" there can be, laid in the same
 * place as the real ones, so the box is as large as the largest of them from the prerendered page
 * on, and nothing under it moves once the browser knows who is there.
 */
export function ActionsSizer() {
  const button = cn(buttonVariants(), HOME_ACTION)
  return GETTING_STARTED_STEPS.map((step) => (
    <div
      key={step}
      aria-hidden="true"
      className={cn(HOME_SIGNED_IN_ROW, 'invisible')}
    >
      <span className={button}>{m.home_open_projects()}</span>
      <span className={button} {...{ [SECOND_BUTTON_ATTRIBUTE]: '' }}>
        {CONTINUE_LABEL[step]()}
      </span>
    </div>
  ))
}
