import { m } from '#/paraglide/messages'
import { cornerPoint } from '../cropHandles'
import type { HTMLAttributes } from 'react'
import type { CropCorner } from '../cropHandles'
import type { Crop } from '../prepare'

const LABELS: Record<CropCorner, () => string> = {
  'top-left': m.picture_crop_top_left,
  'top-right': m.picture_crop_top_right,
  'bottom-right': m.picture_crop_bottom_right,
  'bottom-left': m.picture_crop_bottom_left,
}

const CURSORS: Record<CropCorner, string> = {
  'top-left': 'cursor-nwse-resize',
  'bottom-right': 'cursor-nwse-resize',
  'top-right': 'cursor-nesw-resize',
  'bottom-left': 'cursor-nesw-resize',
}

const pct = (share: number) => `${share * 100}%`

/**
 * A square handle on a corner: dragged, it moves the corner's two edges; focused, all four arrow
 * keys move it. Its name says where it stands, so a screen reader hears the change.
 */
export function CropCornerHandle(props: {
  crop: Crop
  corner: CropCorner
  describedBy: string
  handlers: HTMLAttributes<HTMLDivElement>
}) {
  const at = cornerPoint(props.crop, props.corner)
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={m.picture_crop_corner_at({
        corner: LABELS[props.corner](),
        x: Math.round(at.x * 100),
        y: Math.round(at.y * 100),
      })}
      aria-describedby={props.describedBy}
      className={`bg-primary focus-visible:ring-ring absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-white shadow outline-none focus-visible:ring-4 ${CURSORS[props.corner]}`}
      style={{ left: pct(at.x), top: pct(at.y) }}
      {...props.handlers}
    />
  )
}
