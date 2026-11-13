import { MousePointer2, Pentagon, Square, Trash2 } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'
import type { LucideIcon } from 'lucide-react'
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
]

/** Tool switcher and actions on the selection, floating over the canvas. */
export function Toolbar() {
  const tool = useEditor((state) => state.tool)
  const setTool = useEditor((state) => state.setTool)
  const selectedRoomId = useEditor((state) => state.selectedRoomId)
  const deleteRoom = useEditor((state) => state.deleteRoom)

  return (
    <div
      role="group"
      aria-label={m.editor_tools_label()}
      className="bg-card absolute top-4 left-4 flex items-center gap-1 rounded-xl border p-1 shadow-sm"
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
      {selectedRoomId && (
        <>
          <span className="bg-border mx-1 h-5 w-px" aria-hidden="true" />
          <Button
            variant="ghost"
            size="sm"
            aria-keyshortcuts="Delete"
            title={`${m.editor_delete_room()} (Delete)`}
            onClick={() => {
              deleteRoom(selectedRoomId)
              // This button is about to disappear with the selection.
              focusEditorCanvas()
            }}
          >
            <Trash2 />
            {m.editor_delete_room()}
          </Button>
        </>
      )}
    </div>
  )
}
