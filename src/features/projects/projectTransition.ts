/**
 * A1 (`docs/DESIGN.md`, "Motion"): a project card grows into the editor and the editor goes back
 * into its card, with the View Transitions API. Two things continue from one screen to the other,
 * the plan's picture and the project's name; the rest of the old screen is gone before the new one
 * comes (`html.project-transition` in `src/styles.css`). Browsers without the API, and anyone who
 * asked for less motion, simply navigate.
 */

/** The `view-transition-name`s of what continues. */
export const VIEW_NAMES = {
  plan: 'project-plan',
  title: 'project-title',
} as const

/** On `<html>` while the transition runs: its CSS applies to this transition only. */
const ROOT_CLASS = 'project-transition'

/**
 * The longest the transition waits for the next screen (the editor reads the project from the
 * browser's database first, usually in a few milliseconds): the page is never held longer.
 */
export const WAIT_FOR_NEXT_MS = 300

/** The transition under way, if any: what continues must stay on the page until it ends. */
let running: Promise<void> | null = null

/**
 * Resolves once no transition is running. An element the transition took a picture of must stay
 * until then: the browser cuts the transition short when one is removed.
 */
export function afterTransition(): Promise<void> {
  return running ?? Promise.resolve()
}

/** The elements that continue, on one screen. */
export interface Continuing {
  plan: Element | null
  title: Element | null
}

interface ClickLike {
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  defaultPrevented: boolean
}

/** A click the app handles itself; a new tab, a new window or a download stays the browser's. */
export function isPlainClick(event: ClickLike): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    !event.defaultPrevented
  )
}

/** Whether this browser runs the transition, and the person wants motion. */
export function canTransition(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * What `find` gives once it gives something, or null after `limitMs`. Asked on a timer: while a
 * view transition waits for its update, the page does not render, so animation frames do not come.
 */
export function waitForNext<T>(
  find: () => T | null,
  limitMs: number,
): Promise<T | null> {
  const end = Date.now() + limitMs
  return new Promise((resolve) => {
    const ask = () => {
      const found = find()
      if (found !== null || Date.now() >= end) resolve(found)
      else setTimeout(ask, 10)
    }
    ask()
  })
}

function setNames(continuing: Continuing, on: boolean) {
  const set = (element: Element | null, name: string) => {
    if (element instanceof HTMLElement || element instanceof SVGElement)
      element.style.setProperty('view-transition-name', on ? name : null)
  }
  set(continuing.plan, VIEW_NAMES.plan)
  set(continuing.title, VIEW_NAMES.title)
}

/**
 * Goes to the next screen with the transition: `from` continues into what `findNext` finds there
 * (null until the next screen is shown). Without the transition it only navigates.
 */
export function transitionTo(options: {
  from: Continuing
  navigate: () => Promise<unknown>
  findNext: () => Continuing | null
}): void {
  if (!canTransition()) {
    void options.navigate()
    return
  }
  const root = document.documentElement
  setNames(options.from, true)
  root.classList.add(ROOT_CLASS)
  let next: Continuing | null = null
  const transition = document.startViewTransition(async () => {
    // The old screen is captured by now; its names go, so the new screen's can be the only ones.
    setNames(options.from, false)
    await options.navigate()
    next = await waitForNext(options.findNext, WAIT_FOR_NEXT_MS)
    if (next) setNames(next, true)
  })
  // A transition that cannot run (an error in the update) leaves the navigation done; nothing to report.
  transition.ready.catch(() => undefined)
  const done = transition.finished
    .catch(() => undefined)
    .finally(() => {
      if (next) setNames(next, false)
      root.classList.remove(ROOT_CLASS)
      if (running === done) running = null
    })
  running = done
}
