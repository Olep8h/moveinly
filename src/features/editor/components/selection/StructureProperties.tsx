import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import { MIN_ITEM_SIZE_MM } from '../../state/editorStore'
import { LengthField } from '../LengthField'
import type { Structure } from '#/domain'
import { PanelFrame } from './PanelFrame'

export function StructureProperties({ structure }: { structure: Structure }) {
  const setStructureSize = useEditor((state) => state.setStructureSize)
  const setStructureRotation = useEditor((state) => state.setStructureRotation)
  const setStructureShape = useEditor((state) => state.setStructureShape)
  return (
    <PanelFrame title={m.editor_structure_title()}>
      <div
        role="group"
        aria-label={m.editor_field_shape()}
        className="flex flex-col gap-1"
      >
        <span className="text-xs" aria-hidden="true">
          {m.editor_field_shape()}
        </span>
        <div className="bg-muted grid grid-cols-2 gap-0.5 rounded-md p-0.5">
          {(
            [
              ['rect', m.editor_shape_rect()],
              ['ellipse', m.editor_shape_ellipse()],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              aria-pressed={structure.shape.kind === kind}
              className="aria-pressed:bg-card focus-visible:ring-ring text-muted-foreground aria-pressed:text-foreground rounded-sm px-1.5 py-1 text-xs outline-none focus-visible:ring-2 aria-pressed:shadow-xs"
              onClick={() => setStructureShape(structure.id, kind)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <LengthField
        label={m.editor_field_width()}
        testId="structure-width"
        valueMm={structure.width}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={m.editor_item_size_invalid()}
        onCommit={(width) => setStructureSize(structure.id, { width })}
      />
      <LengthField
        label={m.editor_field_depth()}
        testId="structure-depth"
        valueMm={structure.depth}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={m.editor_item_size_invalid()}
        onCommit={(depth) => setStructureSize(structure.id, { depth })}
      />
      <LengthField
        kind="angle"
        label={m.editor_field_rotation()}
        testId="structure-rotation"
        valueMm={structure.rotation}
        invalidText={m.editor_item_rotation_invalid()}
        onCommit={(degrees) => setStructureRotation(structure.id, degrees)}
      />
    </PanelFrame>
  )
}
