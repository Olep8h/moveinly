import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { CROP_CORNERS } from '../cropHandles'
import { isFullCrop } from '../prepare'
import { useCropDrag } from '../useCropDrag'
import { CropCornerHandle } from './CropCornerHandle'
import { CropEdgeHandle } from './CropEdgeHandle'
import type { Crop, CropEdge } from '../prepare'

const EDGES: CropEdge[] = ['left', 'top', 'right', 'bottom']

/**
 * The crop over the picture: what is cut away is dimmed; each edge and each corner has a handle
 * for a pointer and the keyboard, and a drag outside the crop (anywhere while there is none)
 * draws a new one.
 */
export function CropFrame(props: { crop: Crop; onCrop: (crop: Crop) => void }) {
  const { crop } = props
  const drag = useCropDrag(crop, props.onCrop)
  const keysId = useId()
  const pct = (share: number) => `${share * 100}%`
  return (
    <div
      ref={drag.frame}
      data-testid="crop-frame"
      className={`absolute inset-0 touch-none ${isFullCrop(crop) ? 'cursor-crosshair' : ''}`}
      {...drag.surface}
    >
      <p id={keysId} className="sr-only">
        {m.picture_crop_corner_keys()}
      </p>
      {/* The parts cut away, dimmed; a drag there draws a new crop. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 cursor-crosshair bg-black/40"
        style={{ height: pct(crop.top) }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 cursor-crosshair bg-black/40"
        style={{ height: pct(1 - crop.bottom) }}
      />
      <div
        aria-hidden="true"
        className="absolute left-0 cursor-crosshair bg-black/40"
        style={{
          top: pct(crop.top),
          bottom: pct(1 - crop.bottom),
          width: pct(crop.left),
        }}
      />
      <div
        aria-hidden="true"
        className="absolute right-0 cursor-crosshair bg-black/40"
        style={{
          top: pct(crop.top),
          bottom: pct(1 - crop.bottom),
          width: pct(1 - crop.right),
        }}
      />
      <div
        aria-hidden="true"
        className="absolute border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.4)]"
        style={{
          left: pct(crop.left),
          top: pct(crop.top),
          right: pct(1 - crop.right),
          bottom: pct(1 - crop.bottom),
        }}
      />
      {EDGES.map((edge) => (
        <CropEdgeHandle
          key={edge}
          crop={crop}
          edge={edge}
          handlers={drag.edge(edge)}
        />
      ))}
      {CROP_CORNERS.map((corner) => (
        <CropCornerHandle
          key={corner}
          crop={crop}
          corner={corner}
          describedBy={keysId}
          handlers={drag.corner(corner)}
        />
      ))}
    </div>
  )
}
