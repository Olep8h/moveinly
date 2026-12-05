import { PlanThumbnail } from '#/features/projects/components/PlanThumbnail'
import { useCanvasStandIn } from './useCanvasStandIn'

/**
 * The project card's picture of the plan over the canvas (A1): while the canvas loads it stands
 * where the canvas will draw the plan (the transition from the card ends on it) and fades once the
 * canvas has drawn; when the editor is left for the projects it shows where the plan is now, and
 * the transition carries it into the card. Decorative: the canvas is what is used.
 */
export function CanvasStandIn() {
  const standIn = useCanvasStandIn()
  if (!standIn.isShown) return null
  return (
    <div
      ref={standIn.ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 transition-opacity duration-(--duration-base) ease-(--ease-move) ${standIn.isFading ? 'opacity-0' : ''}`}
    >
      {standIn.box && (
        <div
          data-canvas-stand-in=""
          className="absolute"
          style={{
            left: standIn.box.left,
            top: standIn.box.top,
            width: standIn.box.width,
            height: standIn.box.height,
          }}
        >
          <PlanThumbnail plan={standIn.plan} className="size-full" />
        </div>
      )}
    </div>
  )
}
