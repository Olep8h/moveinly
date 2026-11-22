import { Lock, LockOpen, Trash2 } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../../canvas/focus'
import { useSelectionLock } from '../../hooks/useSelectionLock'
import { useEditor } from '../../state/EditorStoreProvider'
import type { ReactNode } from 'react'

export function PanelFrame(props: { title: string; children: ReactNode }) {
  const deleteSelection = useEditor((state) => state.deleteSelection)
  const lock = useSelectionLock()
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
      {lock.isHeldByHost && (
        <p className="text-muted-foreground px-2 text-xs text-pretty">
          {m.editor_locked_by_host()}
        </p>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="justify-start"
        data-testid="selection-lock"
        aria-pressed={lock.isOwnLocked}
        aria-keyshortcuts="L"
        title={`${lock.isOwnLocked ? m.editor_unlock() : m.editor_lock()} (L)`}
        onClick={() => lock.toggle()}
      >
        {lock.isOwnLocked ? <LockOpen /> : <Lock />}
        {lock.isOwnLocked ? m.editor_unlock() : m.editor_lock()}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="justify-start aria-disabled:opacity-50"
        // Kept focusable: the hint line says why it does nothing.
        aria-disabled={lock.isLocked}
        onClick={() => {
          deleteSelection()
          // The panel disappears with the selection (unless it is locked: then nothing goes).
          if (!lock.isLocked) focusEditorCanvas()
        }}
      >
        <Trash2 />
        {m.editor_delete()}
      </Button>
    </section>
  )
}
