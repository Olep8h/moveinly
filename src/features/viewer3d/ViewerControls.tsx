import {
  ArrowUpFromDot,
  FoldVertical,
  Footprints,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  ScanSearch,
} from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { CameraControls } from './useCameraControls'

/**
 * The buttons under the model: turn, zoom, look from above, start again, lower the walls, and walk.
 * On a narrow screen they wrap onto two rows rather than run off it (finding 2 of the mobile audit:
 * "Walk" was out of reach on a phone); "Walk" comes first there, so it is always in the first row.
 */
export function ViewerControls(props: {
  camera: CameraControls
  areWallsLow: boolean
  onToggleWalls: () => void
  /** Starts the walk through the flat; absent when there is nowhere to stand. */
  onWalk?: () => void
}) {
  const { camera } = props
  return (
    <div
      role="group"
      aria-label={m.view3d_controls()}
      className="bg-card absolute bottom-4 left-4 flex max-w-[calc(100%-2rem)] flex-wrap items-center gap-1 rounded-xl border p-1 shadow-sm"
    >
      {(
        [
          [m.view3d_rotate_left(), RotateCcw, camera.turnLeft],
          [m.view3d_rotate_right(), RotateCw, camera.turnRight],
          [m.editor_zoom_out(), Minus, camera.zoomOut],
          [m.editor_zoom_in(), Plus, camera.zoomIn],
          [m.view3d_top(), ArrowUpFromDot, camera.lookFromAbove],
          [m.view3d_reset(), ScanSearch, camera.reset],
        ] as const
      ).map(([label, Icon, action]) => (
        <Button
          key={label}
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          title={label}
          onClick={action}
        >
          <Icon />
        </Button>
      ))}
      <span
        className="bg-border mx-1 h-5 w-px max-sm:hidden"
        aria-hidden="true"
      />
      <Button
        variant={props.areWallsLow ? 'secondary' : 'ghost'}
        size="sm"
        aria-pressed={props.areWallsLow}
        onClick={props.onToggleWalls}
      >
        <FoldVertical />
        {m.view3d_low_walls()}
      </Button>
      {props.onWalk && (
        <Button
          variant="ghost"
          size="sm"
          className="max-sm:order-first max-sm:bg-secondary"
          onClick={props.onWalk}
        >
          <Footprints />
          {m.view3d_walk()}
        </Button>
      )}
    </div>
  )
}
