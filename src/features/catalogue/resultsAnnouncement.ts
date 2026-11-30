// What the panel's live region says: the counts of a search's result. It speaks when the search
// brings something new (another result, more of it loaded, another filter or order), never only
// because the statuses moved with the plan (a drag ended, an edit): that would talk over the
// person at every change.

export interface Announced {
  /** The search the text is about (`searchMark`); null when no list is on show. */
  mark: string | null
  text: string
}

/** Names a search's result as it is on screen: which result, and how many of its pages are loaded. */
export const searchMark = (resultKey: string, loadedPages: number): string =>
  `${loadedPages}:${resultKey}`

/**
 * The live region's text after this render: the new counts when the search is not the one
 * announced last, else what was announced (the same object, so nothing is said again).
 */
export function nextAnnounced(
  previous: Announced,
  mark: string | null,
  text: string,
): Announced {
  if (mark === null)
    return previous.mark === null && previous.text === ''
      ? previous
      : { mark: null, text: '' }
  return mark === previous.mark ? previous : { mark, text }
}
