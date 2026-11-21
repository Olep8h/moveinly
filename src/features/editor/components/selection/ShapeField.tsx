import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import { LengthField } from '../LengthField'
import type { Item } from '#/domain'
import { Choice } from './Choice'

/** The outline of an item: a rectangle, round, or a corner piece with the size and side of its cut. */
export function ShapeField({ item }: { item: Item }) {
  const setItemShape = useEditor((state) => state.setItemShape)
  const setItemCut = useEditor((state) => state.setItemCut)
  const setItemArms = useEditor((state) => state.setItemArms)
  const { shape } = item
  return (
    <>
      <Choice
        label={m.editor_field_shape()}
        value={shape.kind}
        options={[
          ['rect', m.editor_shape_item_rect()],
          ['ellipse', m.editor_shape_item_ellipse()],
          ['l', m.editor_shape_item_l()],
          ['u', m.editor_shape_u()],
        ]}
        columns={2}
        onChange={(kind) => setItemShape(item.id, kind)}
      />
      {shape.kind === 'l' && (
        <>
          <Choice
            label={m.editor_field_cut_side()}
            value={shape.cutSide}
            options={[
              ['left', m.editor_cut_left()],
              ['right', m.editor_cut_right()],
            ]}
            onChange={(cutSide) => setItemCut(item.id, { cutSide })}
          />
          <LengthField
            label={m.editor_field_cut_width()}
            testId="item-cut-width"
            valueMm={shape.cutWidth}
            invalidText={m.editor_item_cut_invalid()}
            onCommit={(cutWidth) => setItemCut(item.id, { cutWidth })}
          />
          <LengthField
            label={m.editor_field_cut_depth()}
            testId="item-cut-depth"
            valueMm={shape.cutDepth}
            invalidText={m.editor_item_cut_invalid()}
            onCommit={(cutDepth) => setItemCut(item.id, { cutDepth })}
          />
        </>
      )}
      {shape.kind === 'u' && (
        <>
          <LengthField
            label={m.editor_field_arm_width()}
            testId="item-arm-width"
            valueMm={shape.armWidth}
            invalidText={m.editor_item_arms_invalid()}
            onCommit={(armWidth) => setItemArms(item.id, { armWidth })}
          />
          <LengthField
            label={m.editor_field_seat_depth()}
            testId="item-seat-depth"
            valueMm={shape.seatDepth}
            invalidText={m.editor_item_arms_invalid()}
            onCommit={(seatDepth) => setItemArms(item.id, { seatDepth })}
          />
        </>
      )}
    </>
  )
}
