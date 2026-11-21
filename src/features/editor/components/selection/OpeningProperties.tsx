import { Copy } from 'lucide-react'
import { formatLength, DEFAULT_WINDOW, isFloorLength } from '#/domain'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../../state/EditorStoreProvider'
import {
  MIN_OPENING_HEIGHT_MM,
  MIN_OPENING_WIDTH_MM,
} from '../../state/editorStore'
import { LengthField } from '../LengthField'
import type { Opening } from '#/domain'
import { PanelFrame } from './PanelFrame'
import { DoorSwing } from './DoorSwing'
import { Choice } from './Choice'

export function OpeningProperties({ opening }: { opening: Opening }) {
  const setOpeningSize = useEditor((state) => state.setOpeningSize)
  const setOpeningOffset = useEditor((state) => state.setOpeningOffset)
  const duplicateOpening = useEditor((state) => state.duplicateOpening)
  const setDoorKind = useEditor((state) => state.setDoorKind)
  const isLeafBlocked = useEditor((state) =>
    state.isDoorLeafBlocked(opening.id),
  )
  const ceilingHeight = useEditor((state) => state.plan.ceilingHeight)
  const heightInvalid = m.editor_opening_height_invalid({
    ceiling: formatLength(ceilingHeight, { unit: 'cm', locale: getLocale() }),
  })

  return (
    <PanelFrame
      title={
        opening.type === 'door'
          ? m.editor_door_title()
          : opening.type === 'passage'
            ? m.editor_passage_title()
            : m.editor_window_title()
      }
    >
      {opening.type !== 'window' && (
        <Choice
          label={m.editor_field_door_kind()}
          value={opening.type === 'passage' ? 'passage' : opening.operation}
          columns={2}
          options={[
            ['swing', m.editor_door_kind_swing()],
            ['sliding', m.editor_door_kind_sliding()],
            ['pocket', m.editor_door_kind_pocket()],
            ['passage', m.editor_door_kind_passage()],
          ]}
          onChange={(kind) => setDoorKind(opening.id, kind)}
        />
      )}
      {opening.type === 'window' && (
        <Choice
          label={m.editor_window_presets()}
          value={isFloorLength(opening) ? 'floor' : 'standard'}
          options={[
            ['standard', m.editor_window_standard()],
            ['floor', m.editor_window_floor()],
          ]}
          onChange={(preset) => {
            // The pressed option is what the window already is: its own sizes are kept.
            if ((preset === 'floor') === isFloorLength(opening)) return
            // A window to the floor is a little higher than a door; a standard one has a sill to lean on.
            const sillHeight =
              preset === 'floor' ? 0 : DEFAULT_WINDOW.sillHeight
            const wanted = preset === 'floor' ? 2100 : DEFAULT_WINDOW.height
            setOpeningSize(opening.id, {
              sillHeight,
              height: Math.min(wanted, ceilingHeight - sillHeight),
            })
          }}
        />
      )}
      <LengthField
        label={m.editor_field_width()}
        testId="opening-width"
        valueMm={opening.width}
        minMm={MIN_OPENING_WIDTH_MM}
        invalidText={m.editor_opening_width_invalid()}
        onCommit={(width) => setOpeningSize(opening.id, { width })}
      />
      <LengthField
        label={m.editor_field_height()}
        testId="opening-height"
        valueMm={opening.height}
        minMm={MIN_OPENING_HEIGHT_MM}
        invalidText={heightInvalid}
        onCommit={(height) => setOpeningSize(opening.id, { height })}
      />
      {opening.type === 'window' && (
        <LengthField
          label={m.editor_field_sill()}
          testId="opening-sill"
          valueMm={opening.sillHeight}
          minMm={0}
          invalidText={heightInvalid}
          onCommit={(sillHeight) => setOpeningSize(opening.id, { sillHeight })}
        />
      )}
      <LengthField
        label={m.editor_field_offset()}
        testId="opening-offset"
        valueMm={opening.offset}
        minMm={0}
        invalidText={m.editor_opening_offset_invalid()}
        onCommit={(offset) => setOpeningOffset(opening.id, offset)}
      />
      {opening.type === 'door' && <DoorSwing door={opening} />}
      {isLeafBlocked && (
        <p role="status" className="text-xs text-amber-700">
          {m.editor_door_leaf_blocked()}
        </p>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="justify-start"
        onClick={() => duplicateOpening(opening.id)}
      >
        <Copy />
        {m.editor_item_duplicate()}
      </Button>
    </PanelFrame>
  )
}
