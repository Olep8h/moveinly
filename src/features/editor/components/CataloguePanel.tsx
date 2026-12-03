import { useId, useState } from 'react'
import { Search } from 'lucide-react'
import { formatLength } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { focusEditorCanvas } from '../canvas/focus'
import {
  CATALOGUE,
  ITEM_CATEGORIES,
  searchCatalogue,
  templateOf,
} from '../items/catalogue'
import { useEditor } from '../state/EditorStoreProvider'

/** Drag data type of a catalogue entry dragged onto the plan; the data is the entry's `kind`. */
export const CATALOGUE_DRAG_TYPE = 'application/x-moveinly-item'

/**
 * The furniture catalogue, the "Furniture" tab of the left panel (`LeftPanel`): search, then
 * entries by category. Clicking an entry adds it to the middle of the view; dragging it onto the
 * plan puts it where it is dropped.
 */
export function CataloguePanel() {
  const searchId = useId()
  const [query, setQuery] = useState('')
  const addItem = useEditor((state) => state.addItem)
  const locale = getLocale()
  const size = (mm: number) => formatLength(mm, { unit: 'cm', locale })

  const found = searchCatalogue(CATALOGUE, query)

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
        {m.editor_catalogue_help()}
      </p>

      <div
        data-wheel-scroll
        className="mt-1 flex min-h-0 flex-1 flex-col overflow-y-auto"
      >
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
        {ITEM_CATEGORIES.map((category) => {
          const entries = found.filter(
            (entry) => entry.category === category.id,
          )
          if (entries.length === 0) return null
          const headingId = `catalogue-${category.id}`
          return (
            <div key={category.id}>
              <h3
                id={headingId}
                className="text-muted-foreground bg-card sticky top-0 px-2 pt-2 pb-1 text-xs font-medium"
              >
                {category.label()}
              </h3>
              <ul aria-labelledby={headingId} className="flex flex-col gap-0.5">
                {entries.map((entry) => (
                  // The button's name is its visible text ("Sofa", WCAG 2.5.3); what it does and
                  // the size, which sits beside it, are its description ("Add to the plan, 220 × 95").
                  // The button's ::after covers the row, so the whole row is the target.
                  <li
                    key={entry.kind}
                    className="hover:bg-accent has-[:focus-visible]:ring-ring relative flex items-center gap-2 rounded-md px-2 py-1.5 text-sm has-[:focus-visible]:ring-2"
                  >
                    <button
                      type="button"
                      draggable
                      aria-describedby={`catalogue-add-hint ${headingId}-${entry.kind}-size`}
                      className="flex min-w-0 flex-1 cursor-grab items-center gap-2 text-left outline-hidden after:absolute after:inset-0 after:rounded-md after:content-[''] active:cursor-grabbing"
                      onClick={() => {
                        addItem(templateOf(entry))
                        // The new item is selected: arrows and Q/E act on it from the canvas.
                        focusEditorCanvas()
                      }}
                      onDragStart={(event) => {
                        event.dataTransfer.setData(
                          CATALOGUE_DRAG_TYPE,
                          entry.kind,
                        )
                        event.dataTransfer.effectAllowed = 'copy'
                      }}
                    >
                      <span
                        className="size-3.5 shrink-0 rounded-[3px] border"
                        style={{ backgroundColor: entry.color }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 leading-tight text-pretty">
                        {entry.label()}
                      </span>
                    </button>
                    <span
                      id={`${headingId}-${entry.kind}-size`}
                      className="text-muted-foreground pointer-events-none relative ml-auto shrink-0 text-xs tabular-nums"
                    >
                      {size(entry.width)} × {size(entry.depth)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </>
  )
}
