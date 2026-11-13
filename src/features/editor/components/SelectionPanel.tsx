import { Trash2 } from 'lucide-react'
import { wallCentreLength } from '#/domain'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'
import { MIN_WALL_LENGTH_MM, MIN_WALL_THICKNESS_MM } from '../state/editorStore'
import { LengthField } from './LengthField'
import type { ReactNode } from 'react'
import type { Wall } from '#/domain'

/** Exact sizes of the selected wall, with a way to change them from the keyboard. */
export function SelectionPanel() {
  const wall = useEditor((state) =>
    state.selection?.kind === 'wall'
      ? (state.plan.walls.find((entry) => entry.id === state.selection?.id) ??
        null)
      : null,
  )

  if (wall) return <WallProperties wall={wall} />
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
