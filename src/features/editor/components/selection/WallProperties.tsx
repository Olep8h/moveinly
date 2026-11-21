import { SquareSplitHorizontal } from 'lucide-react'
import { wallCentreLength } from '#/domain'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import {
  MIN_WALL_LENGTH_MM,
  MIN_WALL_THICKNESS_MM,
} from '../../state/editorStore'
import { LengthField } from '../LengthField'
import type { Wall } from '#/domain'
import { PanelFrame } from './PanelFrame'

export function WallProperties({ wall }: { wall: Wall }) {
  const setWallLength = useEditor((state) => state.setWallLength)
  const setWallThickness = useEditor((state) => state.setWallThickness)
  const splitRoomAtWall = useEditor((state) => state.splitRoomAtWall)
  // This wall runs from one wall of a room to another: it can divide the room in two.
  const canSplit = useEditor((state) => state.canSplitRoomAt(wall.id))
  const newRoomName = useEditor((state) =>
    m.editor_room_default_name({ number: state.roomsCreated + 1 }),
  )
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
      {canSplit && (
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => splitRoomAtWall(wall.id, newRoomName)}
        >
          <SquareSplitHorizontal />
          {m.editor_wall_split_room()}
        </Button>
      )}
    </PanelFrame>
  )
}
