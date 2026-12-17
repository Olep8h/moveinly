/**
 * Whether the 3D view takes the keyboard focus as it appears. It comes a moment after it was asked
 * for (three.js is a chunk of its own, seconds away on a slow connection), and a person may have
 * gone on meanwhile: to the shopping list, to the project's name. Then the focus is theirs.
 *
 * `before` is what had the focus when the view was asked for (its button, as a rule), `now` what
 * has it as the view appears.
 */
export function takesFocusOnArrival(
  before: Element | null,
  now: Element | null,
): boolean {
  return now === null || now === now.ownerDocument.body || now === before
}
