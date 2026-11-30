// The "Getting started" list on the projects page: five steps, each ticked by what the person has
// really done (worked out from the account and its plans, not from clicks), except the catalogue,
// whose flag the account keeps. Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md
import type { StoredProject } from './repository'

export const GETTING_STARTED_STEPS = [
  'style',
  'project',
  'item',
  'product',
  'catalogue',
] as const

export type GettingStartedStep = (typeof GETTING_STARTED_STEPS)[number]

export type GettingStartedTicks = Record<GettingStartedStep, boolean> & {
  /** How many of the five are done. */
  done: number
}

export function gettingStartedTicks(input: {
  hasStyle: boolean
  projectCount: number
  itemCount: number
  productCount: number
  choseFromCatalogue: boolean
}): GettingStartedTicks {
  const ticks = {
    style: input.hasStyle,
    project: input.projectCount > 0,
    item: input.itemCount > 0,
    product: input.productCount > 0,
    catalogue: input.choseFromCatalogue,
  }
  const done = GETTING_STARTED_STEPS.filter((step) => ticks[step]).length
  return { ...ticks, done }
}

/** The first step not done yet; null when all are. */
export function nextGettingStartedStep(
  ticks: GettingStartedTicks,
): GettingStartedStep | null {
  return GETTING_STARTED_STEPS.find((step) => !ticks[step]) ?? null
}

/** The list goes once the person hid it, or did all five. */
export function isGettingStartedShown(
  ticks: GettingStartedTicks,
  dismissed: boolean,
): boolean {
  return !dismissed && ticks.done < GETTING_STARTED_STEPS.length
}

/** What the account's projects in this browser hold, from the list already read (no plan is read again). */
export function gettingStartedCounts(projects: ReadonlyArray<StoredProject>) {
  let itemCount = 0
  let productCount = 0
  for (const { plan } of projects) {
    itemCount += plan?.items.length ?? 0
    productCount += plan?.products.length ?? 0
  }
  return { projectCount: projects.length, itemCount, productCount }
}
