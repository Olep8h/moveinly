// Where the focus goes when "Find in catalogue" closes: back to the item it was open for (its
// button in the item's panel), else the plan. Never another item's button (review of 2026-11-30).
import { focusEditorCanvas } from '#/features/editor/canvas/focus'

/** The attribute of the buttons that open the finder from the item's panel; its value is the item's id. */
export const FINDER_TRIGGER_ATTRIBUTE = 'data-catalogue-finder-trigger'

/** The selector of one item's "Find in catalogue" button. */
export function finderTriggerSelector(itemId: string): string {
  const quoted = itemId.replace(/["\\]/g, (character) => `\\${character}`)
  return `[${FINDER_TRIGGER_ATTRIBUTE}="${quoted}"]:not(:disabled)`
}

/** Puts the focus on the item's "Find in catalogue" button, or on the plan when it has none. */
export function focusFinderTrigger(itemId: string): void {
  const trigger = document.querySelector<HTMLElement>(
    finderTriggerSelector(itemId),
  )
  if (trigger) trigger.focus()
  else focusEditorCanvas()
}
