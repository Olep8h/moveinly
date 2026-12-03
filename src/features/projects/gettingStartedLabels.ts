import { m } from '#/paraglide/messages'
import type { GettingStartedStep } from './gettingStarted'

/** The name of each step of "Getting started", as the list and its skeleton show it. */
export const GETTING_STARTED_LABELS: Record<GettingStartedStep, () => string> =
  {
    style: m.getting_started_style,
    project: m.getting_started_project,
    item: m.getting_started_item,
    product: m.getting_started_product,
    catalogue: m.getting_started_catalogue,
  }
