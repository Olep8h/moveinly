import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import { ITEM_COLORS } from '../../items/palette'

/** The colour of an item, picked from the fixed palette. */
export function ColorField({
  itemId,
  color,
}: {
  itemId: string
  color: string
}) {
  const setItemColor = useEditor((state) => state.setItemColor)
  return (
    <div
      role="group"
      aria-label={m.editor_item_color()}
      className="flex flex-col gap-1.5"
    >
      <span className="text-xs" aria-hidden="true">
        {m.editor_item_color()}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {ITEM_COLORS.map((option) => (
          <button
            key={option.value}
            type="button"
            data-testid="item-color"
            aria-label={option.label()}
            title={option.label()}
            aria-pressed={option.value === color}
            className="aria-pressed:ring-primary focus-visible:ring-ring size-5 rounded-full border outline-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-offset-1"
            style={{ backgroundColor: option.value }}
            onClick={() => setItemColor(itemId, option.value)}
          />
        ))}
      </div>
    </div>
  )
}
