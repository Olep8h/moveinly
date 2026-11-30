import { useState } from 'react'
import { nextAnnounced } from './resultsAnnouncement'
import type { Announced } from './resultsAnnouncement'

/** The text for the panel's live region: new counts only when the search brought something new. */
export function useResultsAnnouncement(
  mark: string | null,
  text: string,
): string {
  const [announced, setAnnounced] = useState<Announced>({
    mark: null,
    text: '',
  })
  const next = nextAnnounced(announced, mark, text)
  if (next !== announced) setAnnounced(next)
  return next.text
}
