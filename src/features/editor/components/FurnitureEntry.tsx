import { formatLength } from '#/domain'
import { getLocale } from '#/paraglide/runtime'
import { focusEditorCanvas } from '../canvas/focus'
import { templateOf } from '../items/catalogue'
import { useEditor } from '../state/EditorStoreProvider'
import type { CatalogueEntry } from '../items/catalogue'

/** Drag data type of a catalogue entry dragged onto the plan; the data is the entry's `kind`. */
export const CATALOGUE_DRAG_TYPE = 'application/x-moveinly-item'

/**
 * One piece of the furniture list. Clicking it adds it to the middle of the view; dragging it onto
 * the plan puts it where it is dropped. The button's name is its visible text ("Sofa", WCAG 2.5.3);
 * what it does and the size beside it are its description ("Add to the plan, 220 × 95"). The
 * button's ::after covers the row, so the whole row is the target.
 */
export function FurnitureEntry(props: {
  entry: CatalogueEntry
  idPrefix: string
  /** Added from a phone's sheet: it says so instead of focusing the plan. */
  onAdded?: () => void
}) {
  const { entry } = props
  const addItem = useEditor((state) => state.addItem)
  const locale = getLocale()
  const size = (mm: number) => formatLength(mm, { unit: 'cm', locale })
  const sizeId = `${props.idPrefix}-${entry.kind}-size`
  return (
    <li className="hover:bg-accent has-[:focus-visible]:ring-ring relative flex items-center gap-2 rounded-md py-1.5 pr-2 pl-8 text-sm has-[:focus-visible]:ring-2">
      <button
        type="button"
        draggable
        aria-describedby={`catalogue-add-hint ${sizeId}`}
        className="flex min-w-0 flex-1 cursor-grab items-center gap-2 text-left outline-hidden after:absolute after:inset-0 after:rounded-md after:content-[''] active:cursor-grabbing"
        onClick={() => {
          addItem(templateOf(entry))
          if (props.onAdded) return props.onAdded()
          // The new item is selected: arrows and Q/E act on it from the canvas.
          focusEditorCanvas()
        }}
        onDragStart={(event) => {
          event.dataTransfer.setData(CATALOGUE_DRAG_TYPE, entry.kind)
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
        id={sizeId}
        className="text-muted-foreground pointer-events-none relative ml-auto shrink-0 text-xs tabular-nums"
      >
        {size(entry.width)} × {size(entry.depth)}
      </span>
    </li>
  )
}
