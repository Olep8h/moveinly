import { MOTION } from '#/lib/motion'

/**
 * H1, "the plan draws itself" (`docs/mockups/2026-12-04-motion/h1-plan-draws-itself.html`): when each
 * part of the home page's plan comes, as CSS animations (`@keyframes reveal-*` in `src/styles.css`).
 * The brand's dimension line extends, the walls are drawn, the sizes count up, the windows and doors
 * open, the rooms are named, the furniture lands, a product's price lands on the sofa and the room's
 * budget fills. Once per visit, at most 5 s (`docs/DESIGN.md`, "Motion").
 */
export const REVEAL_TOTAL_MS = 4100

export type RevealPart =
  | 'dimension'
  | 'size'
  | 'wall'
  | 'window'
  | 'door'
  | 'name'
  | 'item'
  | 'tag'
  | 'budget'
  | 'bar'

/** The keyframes each part plays (`reveal-<name>` in `src/styles.css`). */
export type RevealKeyframes =
  | 'extend'
  | 'count'
  | 'draw'
  | 'open'
  | 'swing'
  | 'fade'
  | 'land'
  | 'tag'
  | 'rise'
  | 'fill'

export interface RevealStep {
  part: RevealPart
  /** Which of the parts of its kind, in the order they are drawn. */
  index: number
  delay: number
  duration: number
  easing: string
  keyframes: RevealKeyframes
}

/** How many of each part the picture has. */
export interface RevealCounts {
  walls: number
  windows: number
  doors: number
  names: number
  items: number
}

const BASE = MOTION.base * 1000
const EASE = {
  enter: 'var(--ease-enter)',
  move: 'var(--ease-move)',
  land: 'var(--ease-land)',
  settle: 'var(--ease-settle)',
} as const

/** Each part's step; the timings are the mockup's, which the owner accepted (2026-12-05). */
export function revealTimeline(counts: RevealCounts): RevealStep[] {
  const steps: RevealStep[] = []
  const add = (
    part: RevealPart,
    count: number,
    timing: (index: number) => Omit<RevealStep, 'part' | 'index'>,
  ) => {
    for (let index = 0; index < count; index++)
      steps.push({ part, index, ...timing(index) })
  }
  add('dimension', 1, () => ({
    delay: 0,
    duration: 500,
    easing: EASE.enter,
    keyframes: 'extend',
  }))
  // The outer ring first, drawn around; then the inner walls, one after another.
  add('wall', counts.walls, (index) => ({
    delay: index === 0 ? 250 : 700 + (index - 1) * 120,
    duration: index === 0 ? 900 : 380,
    easing: EASE.move,
    keyframes: 'draw',
  }))
  add('size', 2, () => ({
    delay: 400,
    duration: 800,
    easing: EASE.enter,
    keyframes: 'count',
  }))
  add('window', counts.windows, (index) => ({
    delay: 1350 + index * 50,
    duration: BASE,
    easing: EASE.enter,
    keyframes: 'open',
  }))
  add('door', counts.doors, (index) => ({
    delay: 1450 + index * 60,
    duration: 300,
    easing: EASE.move,
    keyframes: 'swing',
  }))
  add('name', counts.names, (index) => ({
    delay: 1700 + index * 80,
    duration: BASE,
    easing: EASE.enter,
    keyframes: 'fade',
  }))
  add('item', counts.items, (index) => ({
    delay: 1850 + index * 60,
    duration: 450,
    easing: EASE.land,
    keyframes: 'land',
  }))
  add('tag', 1, () => ({
    delay: 2850,
    duration: 450,
    easing: EASE.land,
    keyframes: 'tag',
  }))
  add('budget', 1, () => ({
    delay: 3150,
    duration: BASE,
    easing: EASE.enter,
    keyframes: 'rise',
  }))
  add('bar', 1, () => ({
    delay: 3300,
    duration: 800,
    easing: EASE.settle,
    keyframes: 'fill',
  }))
  return steps
}

/** The CSS `animation` of a step. */
export function animationOf(step: RevealStep): string {
  return `reveal-${step.keyframes} ${step.duration}ms ${step.easing} ${step.delay}ms both`
}
