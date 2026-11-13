import {
  BrickWall,
  DoorOpen,
  Grid2x2,
  MousePointer2,
  Pentagon,
  Square,
  Trash2,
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
