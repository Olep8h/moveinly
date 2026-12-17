// A tap on the home page's steps before React runs. The page is prerendered, so its buttons are on
// the screen while the script is still on its way (a slow phone), and a tap then did nothing. This
// script, in the page's head, notes the step of the last such tap on `<html>`; `HomeStepper` shows
// it once it is alive, and from then on the script notes nothing.

/** On a button of the demo: the step it shows, for a tap before React runs. */
export const EARLY_STEP_ATTRIBUTE = 'data-early-step'
/** On `<html>`: the step asked for, then `taken` once React answers the buttons itself. */
const ASKED_MARK = 'data-asked-step'
const TAKEN = 'taken'

/** Inline, so it listens from the first paint. */
export const EARLY_STEP_SCRIPT = `document.addEventListener('click',function(e){var r=document.documentElement,b=e.target.closest&&e.target.closest('[${EARLY_STEP_ATTRIBUTE}]');if(b&&r.getAttribute('${ASKED_MARK}')!=='${TAKEN}')r.setAttribute('${ASKED_MARK}',b.getAttribute('${EARLY_STEP_ATTRIBUTE}'))},true)`

/** The step asked for before React ran, once; null when there was none. */
export function takeEarlyStep(
  root: Pick<
    Element,
    'getAttribute' | 'setAttribute'
  > = document.documentElement,
): number | null {
  const asked = root.getAttribute(ASKED_MARK)
  root.setAttribute(ASKED_MARK, TAKEN)
  return asked !== null && /^\d+$/.test(asked) ? Number(asked) : null
}
