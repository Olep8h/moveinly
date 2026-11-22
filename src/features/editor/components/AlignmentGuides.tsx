import { mmToPx } from '#/domain'
import { useEditor } from '../state/EditorStoreProvider'

/**
 * Lines across the plan that show what the piece of furniture being dragged is lined up with:
 * the middle between two walls, or a side or the middle of another piece.
 */
export function AlignmentGuides() {
  const guides = useEditor((state) => state.guides)
  const viewport = useEditor((state) => state.viewport)
  if (guides.length === 0) return null
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {guides.map((guide) => {
        const at = mmToPx({ x: guide.at, y: guide.at }, viewport)
        return guide.axis === 'x' ? (
          <span
            key={`x${guide.at}`}
            data-testid="align-guide-x"
            data-kind={guide.kind}
            // The middle between two walls is a solid line; a line shared with another piece is dashed.
            className="border-primary absolute inset-y-0 border-l data-[kind=item]:border-dashed"
            style={{ left: at.x }}
          />
        ) : (
          <span
            key={`y${guide.at}`}
            data-testid="align-guide-y"
            data-kind={guide.kind}
            className="border-primary absolute inset-x-0 border-t data-[kind=item]:border-dashed"
            style={{ top: at.y }}
          />
        )
      })}
    </div>
  )
}
