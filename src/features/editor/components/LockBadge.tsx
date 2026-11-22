import { Lock } from 'lucide-react'
import { mmToPx } from '#/domain'
import { m } from '#/paraglide/messages'
import { selectionAnchor } from '../canvas/picking'
import { useSelectionLock } from '../hooks/useSelectionLock'
import { useEditor } from '../state/EditorStoreProvider'

/**
 * A lock on the selected thing when it is locked: shown on the plan in place of the handles
 * that would move or resize it.
 */
export function LockBadge() {
  const { isLocked } = useSelectionLock()
  // A point of the plan as two numbers: a new object every time would redraw for nothing.
  const x = useEditor((state) => selectionAnchor(state)?.x ?? null)
  const y = useEditor((state) => selectionAnchor(state)?.y ?? null)
  const viewport = useEditor((state) => state.viewport)
  if (!isLocked || x === null || y === null) return null
  const at = mmToPx({ x, y }, viewport)
  return (
    <span
      data-testid="lock-badge"
      title={m.editor_locked_mark()}
      className="bg-card text-muted-foreground pointer-events-none absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border shadow-sm"
      style={{ left: at.x, top: at.y }}
    >
      <Lock className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{m.editor_locked_mark()}</span>
    </span>
  )
}
