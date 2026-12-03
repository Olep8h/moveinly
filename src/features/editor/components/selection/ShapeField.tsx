import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import type { Item } from '#/domain'
import { Choice } from './Choice'

/** The outline of an item: a rectangle, round, a corner piece or a U (their cuts are `ShapeCutFields`). */
export function ShapeField({ item }: { item: Item }) {
  const setItemShape = useEditor((state) => state.setItemShape)
  return (
    <Choice
      label={m.editor_field_shape()}
      value={item.shape.kind}
      options={[
        ['rect', m.editor_shape_item_rect()],
        ['ellipse', m.editor_shape_item_ellipse()],
        ['l', m.editor_shape_item_l()],
        ['u', m.editor_shape_u()],
      ]}
      columns={2}
      onChange={(kind) => setItemShape(item.id, kind)}
    />
  )
}
