import { m } from '#/paraglide/messages'
import { useCropDrag } from '../useCropDrag'
import type { Crop, CropEdge } from '../prepare'

const LABELS: Record<CropEdge, () => string> = {
  left: m.picture_crop_left,
  top: m.picture_crop_top,
  right: m.picture_crop_right,
  bottom: m.picture_crop_bottom,
}

const EDGES: CropEdge[] = ['left', 'top', 'right', 'bottom']

/**
 * The crop over the picture: what is cut away is dimmed, and each edge has a handle that is a
 * slider for the keyboard and can be dragged with a pointer.
 */
export function CropFrame(props: { crop: Crop; onCrop: (crop: Crop) => void }) {
  const { crop } = props
  const drag = useCropDrag(crop, props.onCrop)
  const pct = (share: number) => `${share * 100}%`
  return (
    <div ref={drag.frame} className="absolute inset-0 touch-none">
      {/* The parts cut away, dimmed. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 bg-black/40"
        style={{ height: pct(crop.top) }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 bg-black/40"
        style={{ height: pct(1 - crop.bottom) }}
      />
      <div
        aria-hidden="true"
        className="absolute left-0 bg-black/40"
        style={{
          top: pct(crop.top),
          bottom: pct(1 - crop.bottom),
          width: pct(crop.left),
        }}
      />
      <div
        aria-hidden="true"
        className="absolute right-0 bg-black/40"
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
      {EDGES.map((edge) => {
        const horizontal = edge === 'left' || edge === 'right'
        const at = crop[edge]
        const middle = horizontal
          ? (crop.top + crop.bottom) / 2
          : (crop.left + crop.right) / 2
        return (
          <div
            key={edge}
            role="slider"
            tabIndex={0}
            aria-label={LABELS[edge]()}
            aria-orientation={horizontal ? 'horizontal' : 'vertical'}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(at * 100)}
            aria-valuetext={`${Math.round(at * 100)}%`}
            className="bg-primary focus-visible:ring-ring absolute size-6 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-white shadow outline-none focus-visible:ring-4"
            style={{
              left: pct(horizontal ? at : middle),
              top: pct(horizontal ? middle : at),
            }}
            {...drag.handle(edge)}
          />
        )
      })}
    </div>
  )
}
