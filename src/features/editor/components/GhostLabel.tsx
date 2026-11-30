import { ghostOf, mmToPx } from '#/domain'
import { useEditor } from '../state/EditorStoreProvider'

const cm = (mm: number) => Math.round(mm / 10)

/**
 * The size of the catalogue product whose ghost is on the plan, written in the ghost's middle.
 * The row in the panel already says it to a screen reader: this is for the eye only.
 */
export function GhostLabel() {
  const ghost = useEditor((state) => state.catalogueGhost)
  const plan = useEditor((state) => state.plan)
  const viewport = useEditor((state) => state.viewport)
  const drawn = ghost && ghostOf(plan, ghost.itemId, ghost.size)
  if (!ghost || !drawn) return null
  const at = mmToPx(drawn.footprint, viewport)
  return (
    <span
      data-testid="catalogue-ghost"
      aria-hidden="true"
      className="bg-card text-foreground pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-md border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums shadow-sm"
      style={{ left: at.x, top: at.y }}
    >
      {cm(ghost.size.width)} × {cm(ghost.size.depth)} cm
    </span>
  )
}
