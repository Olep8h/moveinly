import { m } from '#/paraglide/messages'
import type { GettingStartedStep } from '#/features/projects/gettingStarted'

/**
 * The home page's action buttons, all of one kind, so the box they share never changes. A label
 * too long for a phone ("Continue: …" in English at 360 px) wraps inside its button.
 */
export const HOME_ACTION =
  'h-auto min-h-12 max-w-full px-5.5 py-2.5 text-center text-base whitespace-normal'

/** Every place a set of the home page's buttons can take: the guest's, or the signed-in person's. */
export const HOME_ACTION_ROW = 'col-start-1 row-start-1 flex flex-wrap gap-3'

/** "Continue: <the step>" for each step of "Getting started". */
export const CONTINUE_LABEL: Record<GettingStartedStep, () => string> = {
  style: m.home_continue_style,
  project: m.home_continue_project,
  item: m.home_continue_item,
  product: m.home_continue_product,
  catalogue: m.home_continue_catalogue,
}
