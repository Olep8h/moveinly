import { sortNoteText } from '../sortNote'
import type { SearchSort } from '#/server/catalogue/search'

/** What the active order means, under the sorts; nothing for the prices. */
export function SortNote(props: { sort: SearchSort }) {
  const text = sortNoteText(props.sort)
  if (text === null) return null
  return (
    <p className="text-muted-foreground px-1 text-xs text-pretty">{text}</p>
  )
}
