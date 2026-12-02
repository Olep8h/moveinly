import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import { LengthField } from '../LengthField'
import type { Item } from '#/domain'
import { Choice } from './Choice'

/**
 * The cut of a corner piece and the arms of a U: sizes of the item, so they stand by its width
 * and depth (the choice of shape itself is under "More").
 */
export function ShapeCutFields({ item }: { item: Item }) {
  const setItemCut = useEditor((state) => state.setItemCut)
  const setItemArms = useEditor((state) => state.setItemArms)
  const { shape } = item
  if (shape.kind !== 'l' && shape.kind !== 'u') return null
  return (
    <>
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
