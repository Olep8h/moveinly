import { m } from '#/paraglide/messages'
import type { HTMLAttributes } from 'react'
import type { Crop, CropEdge } from '../prepare'

const LABELS: Record<CropEdge, () => string> = {
  left: m.picture_crop_left,
  top: m.picture_crop_top,
  right: m.picture_crop_right,
  bottom: m.picture_crop_bottom,
}

const pct = (share: number) => `${share * 100}%`

/** A round handle in the middle of one edge: a slider for the keyboard, dragged with a pointer. */
export function CropEdgeHandle(props: {
  crop: Crop
  edge: CropEdge
  handlers: HTMLAttributes<HTMLDivElement>
}) {
  const { crop, edge } = props
  const horizontal = edge === 'left' || edge === 'right'
  const at = crop[edge]
  const middle = horizontal
    ? (crop.top + crop.bottom) / 2
    : (crop.left + crop.right) / 2
  return (
    <div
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
      {...props.handlers}
    />
  )
}
