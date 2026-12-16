import {
  BrickWall,
  Cuboid,
  DoorOpen,
  Grid2x2,
  MousePointer2,
  Pentagon,
  Redo2,
  RulerDimensionLine,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'
import type { LucideIcon } from 'lucide-react'
import { DELETE_LABEL, deletableKind } from './selectionKind'
import type { Tool } from '../state/editorStore'

const TOOLS: ReadonlyArray<{
  tool: Tool
  icon: LucideIcon
  label: () => string
  key: string
}> = [
  {
    tool: 'select',
    icon: MousePointer2,
    label: m.editor_tool_select,
    key: 'V',
  },
  { tool: 'rect', icon: Square, label: m.editor_tool_rect, key: 'R' },
  { tool: 'polygon', icon: Pentagon, label: m.editor_tool_polygon, key: 'P' },
  { tool: 'wall', icon: BrickWall, label: m.editor_tool_wall, key: 'W' },
  { tool: 'column', icon: Cuboid, label: m.editor_tool_column, key: 'C' },
  { tool: 'door', icon: DoorOpen, label: m.editor_tool_door, key: 'D' },
  { tool: 'window', icon: Grid2x2, label: m.editor_tool_window, key: 'O' },
]

/** Tool switcher and actions on the selection, floating over the canvas. */
export function Toolbar() {
  const tool = useEditor((state) => state.tool)
  const setTool = useEditor((state) => state.setTool)
  const toggleTape = useEditor((state) => state.toggleTape)
  const selectionKind = useEditor(deletableKind)
  const deleteSelection = useEditor((state) => state.deleteSelection)
  const canUndo = useEditor((state) => state.canUndo)
  const canRedo = useEditor((state) => state.canRedo)
  const undo = useEditor((state) => state.undo)
  const redo = useEditor((state) => state.redo)

  return (
    <div
      role="group"
      aria-label={m.editor_tools_label()}
      data-tour="tools"
      className="bg-card pointer-events-auto flex max-w-full flex-wrap items-center gap-1 rounded-xl border p-1 shadow-sm"
    >
      {TOOLS.map(({ tool: candidate, icon: Icon, label, key }) => (
        <Button
          key={candidate}
          data-tour={candidate === 'wall' ? 'wall' : undefined}
          variant={tool === candidate ? 'secondary' : 'ghost'}
          size="sm"
          aria-pressed={tool === candidate}
          aria-keyshortcuts={key}
          title={`${label()} (${key})`}
          onClick={() => {
            setTool(candidate)
            // The next step happens on the plan; keyboard shortcuts for it need the focus there.
            focusEditorCanvas()
          }}
        >
          <Icon />
          {label()}
        </Button>
      ))}
      <span className="bg-border mx-1 h-5 w-px" aria-hidden="true" />
      {/* It changes nothing, so it stands apart from the tools that draw. */}
      <Button
        variant={tool === 'tape' ? 'secondary' : 'ghost'}
        size="icon-sm"
        aria-label={m.editor_tool_tape()}
        aria-pressed={tool === 'tape'}
        aria-keyshortcuts="M"
        title={`${m.editor_tool_tape()} (M)`}
        onClick={() => {
          toggleTape()
          focusEditorCanvas()
        }}
      >
        <RulerDimensionLine />
      </Button>
      <div role="group" aria-label={m.editor_history_label()} className="flex">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={m.editor_undo()}
          aria-keyshortcuts="Control+Z Meta+Z"
          title={`${m.editor_undo()} (Ctrl+Z)`}
          // aria-disabled keeps the button focusable: disabling it would drop the keyboard focus
          // the moment the last step is undone.
          aria-disabled={!canUndo}
          className="aria-disabled:opacity-40"
          onClick={undo}
        >
          <Undo2 />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={m.editor_redo()}
          aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
          title={`${m.editor_redo()} (Ctrl+Shift+Z)`}
          aria-disabled={!canRedo}
          className="aria-disabled:opacity-40"
          onClick={redo}
        >
          <Redo2 />
        </Button>
      </div>
      {selectionKind && (
        <>
          <span className="bg-border mx-1 h-5 w-px" aria-hidden="true" />
          <Button
            variant="ghost"
            size="sm"
            aria-keyshortcuts="Delete"
            title={`${DELETE_LABEL[selectionKind]()} (Delete)`}
            onClick={() => {
              deleteSelection()
              // This button is about to disappear with the selection.
              focusEditorCanvas()
            }}
          >
            <Trash2 />
            {DELETE_LABEL[selectionKind]()}
          </Button>
        </>
      )}
    </div>
  )
}
