import { useEffect, useState } from 'react'
import { INITIAL_CHOICE, withoutFilter } from './finderChoice'
import type { SearchSort } from '#/server/catalogue/search'
import type { FinderChoice } from './finderChoice'

/** Filters wait this long before they ask, so typing a price is one search, not five. */
export const FILTER_WAIT_MS = 250

/**
 * The panel's sort and filters: `choice` is what the controls show, `asked` what the search
 * uses. A filter reaches the search after `FILTER_WAIT_MS`; a sort at once.
 */
export function useFinderChoice() {
  const [choice, setChoice] = useState<FinderChoice>(INITIAL_CHOICE)
  const [asked, setAsked] = useState<FinderChoice>(INITIAL_CHOICE)

  useEffect(() => {
    if (choice === asked) return
    const timer = setTimeout(() => setAsked(choice), FILTER_WAIT_MS)
    return () => clearTimeout(timer)
  }, [choice, asked])

  return {
    choice,
    asked,
    change: (patch: Partial<FinderChoice>) =>
      setChoice((before) => ({ ...before, ...patch })),
    remove: (chipId: string) =>
      setChoice((before) => withoutFilter(before, chipId)),
    clear: () =>
      setChoice((before) => ({ ...INITIAL_CHOICE, sort: before.sort })),
    setSort: (sort: SearchSort) => {
      const next = { ...choice, sort }
      setChoice(next)
      setAsked(next)
    },
  }
}
