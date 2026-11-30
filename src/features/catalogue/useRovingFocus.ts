import { useCallback, useState } from 'react'
import type { FocusEvent, KeyboardEvent } from 'react'

const ROW = '[data-roving-id]'
const KEYS = ['ArrowDown', 'ArrowUp', 'Home', 'End']

/**
 * One tab stop for a list of rows: the arrows (and Home, End) move the focus between rows, Tab
 * leaves the list or goes into the row's own buttons. Rows carry `data-roving-id`; `ids` are in
 * list order, so the first row is the tab stop until another one has had the focus.
 */
export function useRovingFocus(ids: readonly string[]) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const current =
    activeId !== null && ids.includes(activeId) ? activeId : (ids[0] ?? null)

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
    if (!KEYS.includes(event.key)) return
    const target = event.target as HTMLElement
    // Only on a row itself: on its buttons and links the keys keep their own meaning.
    if (target.dataset.rovingId === undefined) return
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>(ROW)]
    const at = rows.indexOf(target)
    const next =
      event.key === 'Home'
        ? rows[0]
        : event.key === 'End'
          ? rows.at(-1)
          : rows[at + (event.key === 'ArrowDown' ? 1 : -1)]
    event.preventDefault()
    next?.focus()
  }, [])

  const onFocus = useCallback((event: FocusEvent<HTMLElement>) => {
    const row = event.target.closest<HTMLElement>(ROW)
    const id = row?.dataset.rovingId
    if (id !== undefined) setActiveId(id)
  }, [])

  return {
    /** For the element around the rows. */
    listProps: { onKeyDown, onFocus },
    tabIndexOf: (id: string) => (id === current ? 0 : -1),
  }
}
