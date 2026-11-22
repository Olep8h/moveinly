import { useId } from 'react'
import { useWallDivide } from '../../hooks/useWallDivide'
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
  const reasonId = useId()
  const setWallLength = useEditor((state) => state.setWallLength)
  const setWallThickness = useEditor((state) => state.setWallThickness)
  const divide = useWallDivide(wall.id)
  return (
    <PanelFrame title={m.editor_wall_title()}>
      <LengthField
        label={m.editor_field_length()}
        testId="wall-length"
        valueMm={wallCentreLength(wall)}
        minMm={MIN_WALL_LENGTH_MM}
        invalidText={m.editor_wall_length_invalid()}
        onCommit={(valueMm) => {
          if (!setWallLength(wall.id, valueMm)) return false
          // Long enough now to reach from wall to wall: the room is divided, as when a wall is drawn.
          divide.divideIfAcross()
          return true
        }}
      />
      <LengthField
        label={m.editor_field_thickness()}
        testId="wall-thickness"
        valueMm={wall.thickness}
        minMm={MIN_WALL_THICKNESS_MM}
        invalidText={m.editor_wall_thickness_invalid()}
        onCommit={(valueMm) => setWallThickness(wall.id, valueMm)}
      />
      {divide.state !== 'not-in-room' && (
        <Button
          variant="ghost"
          size="sm"
          className="h-auto justify-start py-1.5 text-left whitespace-normal aria-disabled:opacity-50"
          data-testid="wall-divide"
          // Kept focusable when it cannot be used, so that the reason under it can be reached and read.
          aria-disabled={!divide.canDivide}
          aria-describedby={divide.reason ? reasonId : undefined}
          onClick={() => {
            if (divide.canDivide) divide.divide()
          }}
        >
          <SquareSplitHorizontal />
          {divide.label}
        </Button>
      )}
      {divide.reason && (
        <p id={reasonId} className="text-muted-foreground text-xs text-pretty">
          {divide.reason}
        </p>
      )}
    </PanelFrame>
  )
}
