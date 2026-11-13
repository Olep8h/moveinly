import {
  BrickWall,
  DoorOpen,
  Grid2x2,
  MousePointer2,
  Pentagon,
  Redo2,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'
import type { LucideIcon } from 'lucide-react'
import type { EditorState, Tool } from '../state/editorStore'

const DELETE_LABEL = {
  room: m.editor_delete_room,
  wall: m.editor_delete_wall,
  item: m.editor_delete_item,
  door: m.editor_delete_opening_door,
  window: m.editor_delete_opening_window,
}

/** What the Delete button would remove; null when nothing is selected. */
function deletableKind(state: EditorState): keyof typeof DELETE_LABEL | null {
  const { selection } = state
  if (!selection) return null
  if (selection.kind !== 'opening') return selection.kind
  return (
    state.plan.openings.find((opening) => opening.id === selection.id)?.type ??
    null
  )
}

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
  { tool: 'door', icon: DoorOpen, label: m.editor_tool_door, key: 'D' },
  { tool: 'window', icon: Grid2x2, label: m.editor_tool_window, key: 'O' },
]

/** Tool switcher and actions on the selection, floating over the canvas. */
export function Toolbar() {
  const tool = useEditor((state) => state.tool)
  const setTool = useEditor((state) => state.setTool)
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
      className="bg-card absolute top-4 left-4 flex max-w-[calc(100%-19rem)] flex-wrap items-center gap-1 rounded-xl border p-1 shadow-sm"
    >
      {TOOLS.map(({ tool: candidate, icon: Icon, label, key }) => (
        <Button
          key={candidate}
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
