// One button in place of two under the home page's steps, where the stage stands below them (under
// 1024 px): a signed-in person with "Getting started" done or hidden has no "Continue", and the
// row kept for it read as a gap (owner's review, 2026-12-13). The page is prerendered with room for
// two. This browser remembers that the account had no "Continue" the last time, and a script in the
// page's head marks `<html data-one-button>` before the body is painted, so nothing moves on the
// next visits; a rule in `styles.css` drops the second row under that mark.
import { REMEMBERED_ACCOUNT_KEY } from '#/features/account/rememberedAccount'
import type { GettingStartedStep } from '#/features/projects/gettingStarted'

export const ONE_BUTTON_KEY = 'moveinly:home-one-button'
/** The attribute on `<html>`. */
export const ONE_BUTTON_MARK = 'data-one-button'
/** The second button of every set that shares the cell (the guest's, the sizer's). */
export const SECOND_BUTTON_ATTRIBUTE = 'data-home-second'

/** Inline, so it runs before the first paint. A guest (no account remembered) always has two. */
export const ONE_BUTTON_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(ONE_BUTTON_KEY)})==='1'&&localStorage.getItem(${JSON.stringify(REMEMBERED_ACCOUNT_KEY)})!==null)document.documentElement.setAttribute(${JSON.stringify(ONE_BUTTON_MARK)},'')}catch(e){}`

/**
 * Puts the mark on `<html>`, or takes it off, and remembers it. `step` is the next step of "Getting
 * started": null when there is none, undefined while not known (nothing changes then).
 */
export function noteContinueStep(
  step: GettingStartedStep | null | undefined,
  page: {
    root: Pick<Element, 'toggleAttribute'>
    /** Null where the storage is blocked. */
    storage: Pick<Storage, 'setItem' | 'removeItem'> | null
  },
): void {
  if (step === undefined) return
  page.root.toggleAttribute(ONE_BUTTON_MARK, step === null)
  try {
    if (step === null) page.storage?.setItem(ONE_BUTTON_KEY, '1')
    else page.storage?.removeItem(ONE_BUTTON_KEY)
  } catch {
    // Not remembered: the next visit starts with room for two.
  }
}
