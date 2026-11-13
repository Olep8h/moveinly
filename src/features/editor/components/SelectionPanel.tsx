import { FlipHorizontal2, FlipVertical2, Trash2 } from 'lucide-react'
import { formatLength, wallCentreLength } from '#/domain'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'
import {
  MIN_OPENING_HEIGHT_MM,
  MIN_OPENING_WIDTH_MM,
  MIN_WALL_LENGTH_MM,
  MIN_WALL_THICKNESS_MM,
} from '../state/editorStore'
import { LengthField } from './LengthField'
import type { ReactNode } from 'react'
import type { Opening, Wall } from '#/domain'

/** Exact sizes of the selected wall, door or window, with a way to change them from the keyboard. */
export function SelectionPanel() {
  const wall = useEditor((state) =>
    state.selection?.kind === 'wall'
      ? (state.plan.walls.find((entry) => entry.id === state.selection?.id) ??
        null)
      : null,
  )

  const opening = useEditor((state) =>
    state.selection?.kind === 'opening'
      ? (state.plan.openings.find(
          (entry) => entry.id === state.selection?.id,
        ) ?? null)
      : null,
  )

  if (wall) return <WallProperties wall={wall} />
  if (opening) return <OpeningProperties opening={opening} />
  return null
}

function PanelFrame(props: { title: string; children: ReactNode }) {
  const deleteSelection = useEditor((state) => state.deleteSelection)
  return (
    <section
      aria-labelledby="selection-panel-title"
      className="bg-card flex shrink-0 flex-col gap-2 rounded-xl border p-2 shadow-sm"
    >
      <h2
        id="selection-panel-title"
        className="text-muted-foreground px-2 py-1 text-xs font-medium"
      >
        {props.title}
      </h2>
      <div className="flex flex-col gap-2 px-2">{props.children}</div>
      <Button
        variant="ghost"
        size="sm"
        className="justify-start"
        onClick={() => {
          deleteSelection()
          // The panel disappears with the selection.
          focusEditorCanvas()
        }}
      >
        <Trash2 />
        {m.editor_delete()}
      </Button>
    </section>
  )
}

function WallProperties({ wall }: { wall: Wall }) {
  const setWallLength = useEditor((state) => state.setWallLength)
  const setWallThickness = useEditor((state) => state.setWallThickness)
  return (
    <PanelFrame title={m.editor_wall_title()}>
      <LengthField
        label={m.editor_field_length()}
        testId="wall-length"
        valueMm={wallCentreLength(wall)}
        minMm={MIN_WALL_LENGTH_MM}
        invalidText={m.editor_wall_length_invalid()}
        onCommit={(valueMm) => setWallLength(wall.id, valueMm)}
      />
      <LengthField
        label={m.editor_field_thickness()}
        testId="wall-thickness"
        valueMm={wall.thickness}
        minMm={MIN_WALL_THICKNESS_MM}
        invalidText={m.editor_wall_thickness_invalid()}
        onCommit={(valueMm) => setWallThickness(wall.id, valueMm)}
      />
    </PanelFrame>
  )
}

function OpeningProperties({ opening }: { opening: Opening }) {
  const setOpeningSize = useEditor((state) => state.setOpeningSize)
  const setOpeningOffset = useEditor((state) => state.setOpeningOffset)
  const flipDoor = useEditor((state) => state.flipDoor)
  const ceilingHeight = useEditor((state) => state.plan.ceilingHeight)
  const heightInvalid = m.editor_opening_height_invalid({
    ceiling: formatLength(ceilingHeight, { unit: 'cm', locale: getLocale() }),
  })

  return (
    <PanelFrame
      title={
        opening.type === 'door'
          ? m.editor_door_title()
          : m.editor_window_title()
      }
    >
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
      {opening.type === 'door' && (
        <div className="-mx-2 flex flex-col">
          <Button
            variant="ghost"
            size="sm"
            className="justify-start"
            onClick={() => flipDoor(opening.id, 'hinge')}
          >
            <FlipHorizontal2 />
            {m.editor_door_flip_hinge()}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="justify-start"
            onClick={() => flipDoor(opening.id, 'swing')}
          >
            <FlipVertical2 />
            {m.editor_door_flip_swing()}
          </Button>
        </div>
      )}
    </PanelFrame>
  )
}
