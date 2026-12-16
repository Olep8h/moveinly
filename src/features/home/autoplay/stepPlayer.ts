import { OVERVIEW, nextStep, validStep } from '../stepper'
import type { Shown } from '../stepper'

/**
 * The home page's steps playing by themselves (owner, 2026-12-16: hardly anyone pressed "Next
 * step"). From the overview through every step once, each for its own time; it stops on the last
 * one, beside the page's buttons, with no second round. It waits while the stage is off the screen
 * or the tab is hidden, never moves under reduced motion, can be paused (WCAG 2.2.2), and stops for
 * good the moment the visitor does anything in the demo. No DOM here, only timers, so it is tested
 * with fake ones; `useStepPlayer` tells it what the browser knows.
 */

/** `playing` by itself, `paused` by the button, `ended` on the last step, `by-hand` for good. */
type Mode = 'playing' | 'paused' | 'ended' | 'by-hand'

export interface StepPlayerState {
  step: Shown
  /** It is counting down to the next step now. */
  isMoving: boolean
  /** The visitor pressed Pause. */
  isPaused: boolean
  /** Pause / Play is there: false once it ended or the visitor took over. */
  canToggle: boolean
  /** The visitor has done something in the demo: the steps change only by hand. */
  isByHand: boolean
}

/** What must be so for it to move; nothing is, until the browser says. */
export interface MayMove {
  onScreen: boolean
  tabSeen: boolean
  /** The person has not asked for less motion. */
  motion: boolean
}

export interface StepPlayer {
  state: () => StepPlayerState
  subscribe: (onChange: () => void) => () => void
  allow: (change: Partial<MayMove>) => void
  toggle: () => void
  /** The visitor did something in the demo: from now on the steps change only by hand. */
  takeOver: () => void
  pick: (step: number) => void
  next: () => void
}

export function createStepPlayer(options: {
  /** How long each step stands, ms. */
  dwell: readonly number[]
  /** How long the overview stands, ms; asked once, when it starts to count. */
  overviewMs: () => number
}): StepPlayer {
  const { dwell } = options
  const count = dwell.length
  const listeners = new Set<() => void>()
  const may: MayMove = { onScreen: false, tabSeen: false, motion: false }
  let mode: Mode = 'playing'
  let step: Shown = OVERVIEW
  /** What is left of the shown step's time; null before it has started to count. */
  let left: number | null = null
  let running: { timer: ReturnType<typeof setTimeout>; since: number } | null =
    null
  let shown: StepPlayerState = read()

  function read(): StepPlayerState {
    return {
      step,
      isMoving: running !== null,
      isPaused: mode === 'paused',
      canToggle: mode === 'playing' || mode === 'paused',
      isByHand: mode === 'by-hand',
    }
  }

  function hold() {
    if (!running) return
    clearTimeout(running.timer)
    left = Math.max(0, (left ?? 0) - (Date.now() - running.since))
    running = null
  }

  function run() {
    left ??= step === OVERVIEW ? options.overviewMs() : (dwell[step] ?? 0)
    running = { timer: setTimeout(timeIsUp, left), since: Date.now() }
  }

  function show(next: number) {
    hold()
    step = next
    left = null
  }

  function timeIsUp() {
    running = null
    if (step !== OVERVIEW && step >= count - 1) mode = 'ended'
    else show(nextStep(step, count))
    settle()
  }

  /** Starts or holds the count as everything now stands, and tells who listens of a change. */
  function settle() {
    const canRun =
      mode === 'playing' && may.onScreen && may.tabSeen && may.motion
    if (canRun && !running) run()
    if (!canRun) hold()
    const now = read()
    const isSame =
      now.step === shown.step &&
      now.isMoving === shown.isMoving &&
      now.isPaused === shown.isPaused &&
      now.canToggle === shown.canToggle &&
      now.isByHand === shown.isByHand
    if (isSame) return
    shown = now
    for (const listener of listeners) listener()
  }

  function pick(next: number) {
    if (!validStep(next, count)) return
    mode = 'by-hand'
    show(next)
    settle()
  }

  return {
    state: () => shown,
    subscribe(onChange) {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    allow(change) {
      Object.assign(may, change)
      settle()
    },
    toggle() {
      if (mode === 'playing') mode = 'paused'
      else if (mode === 'paused') mode = 'playing'
      settle()
    },
    takeOver() {
      mode = 'by-hand'
      settle()
    },
    pick,
    next: () => pick(nextStep(step, count)),
  }
}
