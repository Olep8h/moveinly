// Where the focus goes when "Find in catalogue" closes: back to the item it was open for (its
// button in the item's panel), else the plan.
import { focusEditorCanvas } from '#/features/editor/canvas/focus'

/** The attribute of the buttons that open the finder from the item's panel. */
export const FINDER_TRIGGER_ATTRIBUTE = 'data-catalogue-finder-trigger'

/** Puts the focus on the item's "Find in catalogue" button, or on the plan when there is none. */
export function focusFinderTrigger(): void {
  const trigger = document.querySelector<HTMLElement>(
    `[${FINDER_TRIGGER_ATTRIBUTE}]:not(:disabled)`,
  )
  if (trigger) trigger.focus()
  else focusEditorCanvas()
}
