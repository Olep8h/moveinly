import { FRAME } from '../layout/frame'
import { COLORS } from '../theme'
import type { Box } from '../layout/frame'

const HANDLE = 34

/**
 * The prepare step's crop over a picture (frame pixels): the part of `picture` outside `box`
 * dimmed, a blue frame with corner handles.
 */
export function CropFrame(props: { picture: Box; box: Box; shown: number }) {
  const { x, y, width, height } = props.box
  const p = props.picture
  const outside = `M${p.x} ${p.y}H${p.x + p.width}V${p.y + p.height}H${p.x}Z M${x} ${y}V${y + height}H${x + width}V${y}Z`
  const corners = [
    [x, y, 1, 1],
    [x + width, y, -1, 1],
    [x + width, y + height, -1, -1],
    [x, y + height, 1, -1],
  ] as const
  return (
    <svg
      width={FRAME.width}
      height={FRAME.height}
      style={{ position: 'absolute', inset: 0, opacity: props.shown }}
    >
      <path d={outside} fill="rgba(25, 23, 20, 0.38)" fillRule="evenodd" />
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill="none"
        stroke={COLORS.accent}
        strokeWidth={4}
      />
      {corners.map(([cx, cy, dx, dy]) => (
        <path
          key={`${cx},${cy}`}
          d={`M${cx} ${cy + dy * HANDLE}V${cy}H${cx + dx * HANDLE}`}
          fill="none"
          stroke={COLORS.accent}
          strokeWidth={12}
          strokeLinecap="square"
        />
      ))}
    </svg>
  )
}
