import { useEditorShortcuts } from '../hooks/useEditorShortcuts'
import { useFileDropGuard } from '../hooks/useFileDropGuard'
import { useHistoryGroups } from '../hooks/useHistoryGroups'
import { useWorkspaceDrop } from '../hooks/useWorkspaceDrop'
import type { ReactNode } from 'react'

/**
 * The area under the header where the plan is edited. While it is mounted, the editor's
 * shortcuts work wherever the focus is on the page, and a drag or a held key is one step to undo.
 */
export function Workspace({ children }: { children: ReactNode }) {
  // In this order: when the workspace goes away, the open undo step is closed first, then
  // the pan key is let go and a shape being drawn is dropped.
  useHistoryGroups()
  useEditorShortcuts()
  useFileDropGuard()
  const drop = useWorkspaceDrop()
  return (
    <main
      // A container: what lies over the plan sizes itself by the plan's width, not the window's.
      className="@container/workspace relative min-h-0 flex-1 overflow-hidden"
      onDragOver={drop.onDragOver}
      onDrop={drop.onDrop}
    >
      {children}
    </main>
  )
}
