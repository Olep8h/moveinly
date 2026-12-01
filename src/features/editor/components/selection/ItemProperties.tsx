import { ItemProduct } from '#/features/products/components/ItemProduct'
import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import { LengthField } from '../LengthField'
import type { Item } from '#/domain'
import { ItemAlign } from './ItemAlign'
import { ItemMore } from './ItemMore'
import { ItemSizes } from './ItemSizes'
import { PanelFrame } from './PanelFrame'
import { NameField } from './NameField'
import { ColorField } from './ColorField'
import { ShapeCutFields } from './ShapeCutFields'

/**
 * The card of a piece of furniture: name and sizes, then its product (with "does not fit" by
 * the sizes), turn and colour, its position, and the rarely needed fields under "More".
 * Duplicate, Rotate, Lock and Delete are icons on the title line (`PanelFrame`).
 */
export function ItemProperties({ item }: { item: Item }) {
  const setItemRotation = useEditor((state) => state.setItemRotation)
  const renameItem = useEditor((state) => state.renameItem)
  // Locked: its place and size are shown, and cannot be changed.
  const isHeld = item.locked === true

  return (
    <PanelFrame title={m.editor_item_title()}>
      <NameField
        testId="item-name"
        name={item.name}
        onRename={(name) => renameItem(item.id, name)}
      />
      <ItemSizes item={item} />
      <ShapeCutFields item={item} />
      <ItemProduct item={item} />
      <div className="flex flex-col gap-2 border-t pt-2">
        <LengthField
          disabled={isHeld}
          kind="angle"
          label={m.editor_field_rotation()}
          testId="item-rotation"
          valueMm={item.rotation}
          invalidText={m.editor_item_rotation_invalid()}
          onCommit={(degrees) => setItemRotation(item.id, degrees)}
        />
        <ColorField itemId={item.id} color={item.color} />
      </div>
      <ItemAlign item={item} disabled={isHeld} />
      <ItemMore item={item} />
    </PanelFrame>
  )
}
