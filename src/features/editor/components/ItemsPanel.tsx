import { formatLength } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../state/EditorStoreProvider'
import { LockMark } from './LockMark'

/**
 * The furniture on the plan: an overview with sizes and overlap warnings,
 * and the way to select an item without the pointer.
 */
export function ItemsPanel() {
  const items = useEditor((state) => state.plan.items)
  const selectedItemId = useEditor((state) =>
    state.selection?.kind === 'item' ? state.selection.id : null,
  )
  const collidingItemIds = useEditor((state) => state.collidingItemIds)
  const doorBlockedItemIds = useEditor((state) => state.doorBlockedItemIds)
  const windowBlockedItemIds = useEditor((state) => state.windowBlockedItemIds)
  const select = useEditor((state) => state.select)

  if (items.length === 0) return null
  const locale = getLocale()
  const size = (mm: number) => formatLength(mm, { unit: 'cm', locale })

  return (
    <section
      aria-labelledby="items-panel-title"
      className="bg-card flex shrink-0 flex-col rounded-xl border p-2 shadow-sm"
    >
      <h2
        id="items-panel-title"
        className="text-muted-foreground px-2 py-1 text-xs font-medium"
      >
        {m.editor_items_placed()}
      </h2>
      <ul
        data-wheel-scroll
        className="flex max-h-40 flex-col gap-0.5 overflow-y-auto"
      >
        {items.map((item) => {
          const isSelected = item.id === selectedItemId
          const isColliding = collidingItemIds.has(item.id)
          const isBlockingDoor = doorBlockedItemIds.has(item.id)
          const isCoveringWindow = windowBlockedItemIds.has(item.id)
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={isSelected}
                className="hover:bg-accent aria-pressed:bg-secondary aria-pressed:text-secondary-foreground focus-visible:ring-ring flex w-full items-baseline justify-between gap-3 rounded-md px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-2"
                onClick={() =>
                  select(isSelected ? null : { kind: 'item', id: item.id })
                }
              >
                <span className="flex min-w-0 items-center gap-1.5 font-medium">
                  <span className="truncate">
                    {item.name || m.editor_item_unnamed()}
                  </span>
                  {item.locked && <LockMark />}
                </span>
                <span
                  className={`shrink-0 text-xs tabular-nums ${isColliding ? 'text-destructive' : isBlockingDoor || isCoveringWindow ? 'text-[#b86e00]' : 'text-muted-foreground'}`}
                >
                  {isColliding
                    ? m.editor_item_overlaps()
                    : isBlockingDoor
                      ? m.editor_item_blocks_door()
                      : isCoveringWindow
                        ? m.editor_item_covers_window()
                        : `${size(item.width)} × ${size(item.depth)}`}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
