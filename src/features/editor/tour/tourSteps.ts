// The editor's first-run tour: four steps, each beside the thing it is about.
import { m } from '#/paraglide/messages'
import { EDITOR_CANVAS_ID } from '../canvas/focus'

export interface TourStep {
  id: 'draw' | 'length' | 'furniture' | 'help'
  /** CSS selector of the thing on the screen; the plan itself when it is not there. */
  target: string
  side: 'right' | 'top' | 'bottom'
  title: () => string
  text: () => string
}

export const PLAN_TARGET = `#${EDITOR_CANVAS_ID}`

export const TOUR_STEPS: ReadonlyArray<TourStep> = [
  {
    id: 'draw',
    target: '[data-tour="tools"]',
    side: 'bottom',
    title: m.tour_draw_title,
    text: m.tour_draw_text,
  },
  {
    id: 'length',
    target: '[data-tour="wall"]',
    side: 'bottom',
    title: m.tour_length_title,
    text: m.tour_length_text,
  },
  {
    id: 'furniture',
    target: '[data-tour="furniture"]',
    side: 'right',
    title: m.tour_furniture_title,
    text: m.tour_furniture_text,
  },
  {
    id: 'help',
    target: '[data-tour="help"]',
    side: 'top',
    title: m.tour_help_title,
    text: m.tour_help_text,
  },
]
