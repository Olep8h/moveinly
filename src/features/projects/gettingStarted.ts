// The "Getting started" list on the projects page: five steps, each ticked by what the person has
// really done (worked out from the account and its plans, not from clicks), except the catalogue,
// whose flag the account keeps. Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md
import type { GettingStartedFlags } from './gettingStartedRemote'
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

/** What the open project holds now: its id and how many items and products its plan has. */
export interface OpenProjectCounts {
  id: string
  itemCount: number
  productCount: number
}

/**
 * The counts with the project open in the editor taken as it is now (its stored copy may be
 * behind, or not stored yet), and the other projects as stored.
 */
export function gettingStartedCountsWithOpen(
  projects: ReadonlyArray<StoredProject>,
  open: OpenProjectCounts,
) {
  const others = gettingStartedCounts(
    projects.filter((project) => project.id !== open.id),
  )
  return {
    projectCount: others.projectCount + 1,
    itemCount: others.itemCount + open.itemCount,
    productCount: others.productCount + open.productCount,
  }
}

/** The account's flags as read for this page: what it said, or that it could not be asked. */
export type GettingStartedRead =
  { status: 'ok'; flags: GettingStartedFlags } | { status: 'failed' }

const NO_FLAGS: GettingStartedFlags = {
  dismissed: false,
  choseFromCatalogue: false,
}

/**
 * An answer of the account taken in beside the flags this page already holds: a flag is never
 * turned off (the account only turns flags on), so a true here stays true even when an answer
 * sent before it reached the account says false.
 */
export function mergeFlags(
  local: GettingStartedFlags | undefined,
  answer: GettingStartedFlags,
): GettingStartedFlags {
  return {
    dismissed: (local?.dismissed ?? false) || answer.dismissed,
    choseFromCatalogue:
      (local?.choseFromCatalogue ?? false) || answer.choseFromCatalogue,
    tourSeen: local?.tourSeen === true ? true : answer.tourSeen,
  }
}

/**
 * The flags the list goes by: the account's, or, while it cannot be read (offline), the last ones
 * this browser heard from it, so a hidden list does not come back. With nothing heard either, none.
 */
export function flagsToShow(
  read: GettingStartedRead,
  lastKnown: GettingStartedFlags | null,
): GettingStartedFlags {
  if (read.status === 'ok') return read.flags
  return lastKnown ?? NO_FLAGS
}

/**
 * What the place of "Getting started" shows: a skeleton of its size while the list is worked out
 * (so it does not appear late and push the page), the list, or nothing. No skeleton for a list
 * the flags heard last say is hidden, nor while the taste profile cannot be read (the list waits
 * hidden then, rather than tick wrong or shimmer for good).
 */
export function gettingStartedPhase(input: {
  /** Projects, taste profile and flags are all known. */
  isKnown: boolean
  /** Known and wanted: not hidden, not all five done. */
  isWanted: boolean
  isTasteUnreadable: boolean
  /** The flags so far (the last ones this browser heard, while the account is asked) say hidden. */
  isDismissedSoFar: boolean
}): 'loading' | 'shown' | 'hidden' {
  if (input.isKnown) return input.isWanted ? 'shown' : 'hidden'
  if (input.isTasteUnreadable || input.isDismissedSoFar) return 'hidden'
  return 'loading'
}
