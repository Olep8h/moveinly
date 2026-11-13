import { formatLength } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { focusEditorCanvas } from '../canvas/focus'
import { ITEM_PRESETS, templateOf } from '../items/presets'
import { useEditor } from '../state/EditorStoreProvider'

/**
 * Furniture: buttons that add an item of a typical size to the middle of the view,
 * and the list of items on the plan, which is also how to select one without the pointer.
 */
export function ItemsPanel() {
  const items = useEditor((state) => state.plan.items)
  const selectedItemId = useEditor((state) =>
    state.selection?.kind === 'item' ? state.selection.id : null,
  )
  const collidingItemIds = useEditor((state) => state.collidingItemIds)
  const addItem = useEditor((state) => state.addItem)
  const select = useEditor((state) => state.select)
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
        {m.editor_items_title()}
      </h2>
      <ul className="grid grid-cols-2 gap-0.5">
        {ITEM_PRESETS.map((preset) => {
          const { icon: Icon } = preset
          return (
            <li key={preset.kind}>
              <button
                type="button"
                aria-label={m.editor_item_add({ name: preset.label() })}
                title={`${preset.label()}, ${size(preset.width)} × ${size(preset.depth)} cm`}
                className="hover:bg-accent focus-visible:ring-ring flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-2"
                onClick={() => {
                  addItem(templateOf(preset))
                  // The new item is selected: arrows and Q/E act on it from the canvas.
                  focusEditorCanvas()
                }}
              >
                <Icon
                  className="text-muted-foreground size-4 shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{preset.label()}</span>
              </button>
            </li>
          )
        })}
      </ul>

      {items.length > 0 && (
        <>
          <h3
            id="items-placed-title"
            className="text-muted-foreground mt-1 border-t px-2 pt-2 pb-1 text-xs font-medium"
          >
            {m.editor_items_placed()}
          </h3>
          <ul
            aria-labelledby="items-placed-title"
            data-wheel-scroll
            className="flex max-h-40 flex-col gap-0.5 overflow-y-auto"
          >
            {items.map((item) => {
              const isSelected = item.id === selectedItemId
              const isColliding = collidingItemIds.has(item.id)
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
                    <span className="truncate font-medium">
                      {item.name || m.editor_item_unnamed()}
                    </span>
                    <span
                      className={`shrink-0 text-xs tabular-nums ${isColliding ? 'text-destructive' : 'text-muted-foreground'}`}
                    >
                      {isColliding
                        ? m.editor_item_overlaps()
                        : `${size(item.width)} × ${size(item.depth)}`}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
