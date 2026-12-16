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
 * Below 1024 px, where the stage comes under the buttons, the guest's two buttons stand one above
 * the other as the signed-in person's do, so the shared cell has no empty row under them (mobile
 * audit, finding 15); under 640 px both sets are as wide as the column.
 *
 * Every place a set of the home page's buttons can take: the guest's, or the signed-in person's.
 * Its lines are packed at the top (`content-start`): the cell is as tall as the sizer's tallest
 * set, and a line stretched to it would make its buttons that tall too. Within a line the buttons
 * still stretch to the tallest of them, so one beside a wrapped "Continue" is as tall as it.
 */
export const HOME_ACTION_ROW =
  'col-start-1 row-start-1 flex flex-wrap content-start gap-3 max-lg:flex-col max-lg:flex-nowrap max-sm:items-stretch sm:max-lg:items-start'

/**
 * A signed-in person's two buttons, one above the other at every width. Side by side, the longest
 * pair ("Open my projects", "Continue: Choose one from the catalogue") filled the column to within
 * 2 px, so a font a little wider (Inter after its fallback, on Linux) put "Continue" on a second
 * line and moved everything under it. Stacked, the box is two buttons tall whatever the font.
 */
export const HOME_SIGNED_IN_ROW =
  'col-start-1 row-start-1 flex flex-col items-start gap-3 max-sm:items-stretch'

/** "Continue: <the step>" for each step of "Getting started". */
export const CONTINUE_LABEL: Record<GettingStartedStep, () => string> = {
  style: m.home_continue_style,
  project: m.home_continue_project,
  item: m.home_continue_item,
  product: m.home_continue_product,
  catalogue: m.home_continue_catalogue,
}
