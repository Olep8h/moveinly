import { m } from '#/paraglide/messages'
import type { GettingStartedStep } from '#/features/projects/gettingStarted'

/**
 * The home page's action buttons: the app's ordinary button (`Button`'s default size, 36 px, 14 px
 * text); the main one stands out by its colour, not its size. All of one kind, so the box they
 * share never changes. A label too long for a narrow phone wraps inside its button.
 */
export const HOME_ACTION =
  'h-auto min-h-9 max-w-full text-center whitespace-normal'

/**
 * Every place a set of the home page's buttons can take: the guest's, or the signed-in person's.
 * The buttons keep their own height (`items-start`, `content-start`): the cell is as tall as the
 * sizer's tallest set, and a button stretched to it would be that tall too.
 */
export const HOME_ACTION_ROW =
  'col-start-1 row-start-1 flex flex-wrap content-start items-start gap-3'

/** "Continue: <the step>" for each step of "Getting started". */
export const CONTINUE_LABEL: Record<GettingStartedStep, () => string> = {
  style: m.home_continue_style,
  project: m.home_continue_project,
  item: m.home_continue_item,
  product: m.home_continue_product,
  catalogue: m.home_continue_catalogue,
}
