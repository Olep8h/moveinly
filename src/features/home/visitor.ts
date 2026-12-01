// What the home page offers under its steps: the guest's two buttons, or, once the browser knows
// someone is signed in, the way to their projects and to the next step of "Getting started".
// The page is prerendered, so all of this is worked out in the browser only.
import {
  gettingStartedTicks,
  nextGettingStartedStep,
} from '#/features/projects/gettingStarted'
import type { GettingStartedStep } from '#/features/projects/gettingStarted'
import type { GettingStartedFlags } from '#/features/projects/gettingStartedRemote'

/** Who the buttons are for: not known yet, nobody signed in, or someone. */
export type HomeVisitor = 'unknown' | 'guest' | 'signed-in'

/**
 * Who is on the page. While the session is being asked, a browser that remembers no signed-in
 * account is taken for a guest's at once (its buttons need not wait for the network); one that
 * does, or that was not read yet (the prerendered page, the first render), waits for the answer,
 * so a signed-in person is never shown the guest's buttons.
 */
export function homeVisitorOf(input: {
  isPending: boolean
  isSignedIn: boolean
  /** Whether this browser remembers a signed-in account; null while not read. */
  remembersAccount: boolean | null
}): HomeVisitor {
  if (input.isSignedIn) return 'signed-in'
  if (!input.isPending) return 'guest'
  return input.remembersAccount === false ? 'guest' : 'unknown'
}

/**
 * Whether the account took the style quiz: undefined while its profile is asked, and when it
 * could not be read (someone who took the quiz is not sent to take it again).
 */
export function hasStyleOf(taste: {
  isPending: boolean
  isFailed: boolean
  hasProfile: boolean
}): boolean | undefined {
  if (taste.isPending || taste.isFailed) return undefined
  return taste.hasProfile
}

/** What the account's projects in this browser hold, as "Getting started" counts it. */
export interface ProjectCounts {
  projectCount: number
  itemCount: number
  productCount: number
}

/**
 * Whether the projects have to be read to know the next step: only with a style taken and the
 * list not hidden. Without a style the next step is the quiz, and a hidden list offers none.
 */
export function needsProjectCounts(
  hasStyle: boolean | undefined,
  flags: GettingStartedFlags | undefined,
): boolean {
  return hasStyle === true && flags !== undefined && !flags.dismissed
}

/**
 * The step "Continue" leads to: undefined while not known, null when there is none (the list was
 * hidden, or all five are done). The same next step as the list on the projects page.
 */
export function homeContinueStep(input: {
  hasStyle?: boolean
  flags?: GettingStartedFlags
  counts?: ProjectCounts
}): GettingStartedStep | null | undefined {
  const { hasStyle, flags, counts } = input
  if (hasStyle === undefined || flags === undefined) return undefined
  if (flags.dismissed) return null
  if (!hasStyle) return 'style'
  if (counts === undefined) return undefined
  return nextGettingStartedStep(
    gettingStartedTicks({
      hasStyle,
      ...counts,
      choseFromCatalogue: flags.choseFromCatalogue,
    }),
  )
}

/** Where a step is done: the quiz, the editor (it opens the latest project or makes the first), the catalogue. */
export function continuePlaceOf(
  step: GettingStartedStep,
): 'quiz' | 'editor' | 'catalogue' {
  if (step === 'style') return 'quiz'
  if (step === 'catalogue') return 'catalogue'
  return 'editor'
}
