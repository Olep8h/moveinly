import { useId, useState } from 'react'
import { EmptyPicture } from '#/components/states/EmptyPicture'
import { Search } from 'lucide-react'
import { RoomGroup } from '#/components/groups/RoomGroup'
import { m } from '#/paraglide/messages'
import { CATALOGUE, ITEM_CATEGORIES, searchCatalogue } from '../items/catalogue'
import { FurnitureEntry } from './FurnitureEntry'
import { useFurnitureGroups } from './useFurnitureGroups'

/**
 * The furniture catalogue, the "Furniture" tab of the left panel (`LeftPanel`): search, then the
 * pieces by room (`RoomGroup`, as on `/catalog`), each room open or folded (`useFurnitureGroups`:
 * the living room alone at first; a search opens the rooms with a match and hides the rest).
 */
export function CataloguePanel(props: {
  /** A phone's sheet: a piece was added from the list (the sheet closes). */
  onAdded?: () => void
  /** The line under the search; the desktop's speaks of clicks and dragging. */
  help?: string
}) {
  const searchId = useId()
  const groupId = useId()
  const [query, setQuery] = useState('')

  const found = searchCatalogue(CATALOGUE, query)
  const rooms = ITEM_CATEGORIES.map((category) => ({
    id: category.id,
    entries: found.filter((entry) => entry.category === category.id),
  })).filter((room) => room.entries.length > 0)
  const { openGroups, toggle } = useFurnitureGroups(
    query,
    rooms.map((room) => room.id),
  )

  return (
    <>
      {/* The first half of every entry's description: hidden, read only through it. */}
      <span id="catalogue-add-hint" hidden>
        {m.editor_catalogue_add_hint()}
      </span>
      <div className="relative mx-1 mt-1">
        <Search
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2"
          aria-hidden="true"
        />
        <label htmlFor={searchId} className="sr-only">
          {m.editor_catalogue_search()}
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          placeholder={m.editor_catalogue_search()}
          className="border-input focus-visible:ring-ring h-8 w-full rounded-md border pr-2 pl-7 text-sm outline-none focus-visible:ring-2"
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
      </div>
      <p className="text-muted-foreground px-2 pt-2 text-xs text-pretty">
        {props.help ?? m.editor_catalogue_help()}
      </p>

      <div
        data-wheel-scroll
        className="mt-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-2"
      >
        {found.length === 0 && (
          <div className="flex justify-center pt-4">
            <EmptyPicture kind="search" />
          </div>
        )}
        {/* Always mounted, so that a screen reader announces what a search found. */}
        <p
          role="status"
          className={
            found.length === 0
              ? 'text-muted-foreground px-2 py-3 text-sm'
              : 'sr-only'
          }
        >
          {found.length === 0
            ? m.editor_catalogue_empty()
            : query.trim() === ''
              ? ''
              : m.editor_catalogue_found({ count: found.length })}
        </p>
        {rooms.map((room, index) => {
          const id = `${groupId}-${room.id}`
          return (
            <RoomGroup
              key={room.id}
              id={id}
              room={room.id}
              count={room.entries.length}
              isFirst={index === 0}
              isOpen={openGroups.includes(room.id)}
              onToggle={() => toggle(room.id)}
              heading="h2"
              headingClassName="bg-card sticky top-0 z-10"
              listClassName="flex flex-col gap-0.5"
            >
              {room.entries.map((entry) => (
                <FurnitureEntry
                  key={entry.kind}
                  entry={entry}
                  idPrefix={id}
                  onAdded={props.onAdded}
                />
              ))}
            </RoomGroup>
          )
        })}
      </div>
    </>
  )
}
