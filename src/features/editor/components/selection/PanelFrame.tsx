import { Trash2 } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../../canvas/focus'
import { useEditor } from '../../state/EditorStoreProvider'
import type { ReactNode } from 'react'

export function PanelFrame(props: { title: string; children: ReactNode }) {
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
