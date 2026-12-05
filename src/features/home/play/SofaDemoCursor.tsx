import type { SofaDemoFrame } from './sofaDemo'

/** The demo's cursor (H2): an arrow that takes the sofa; pressed, it is a little smaller. */
export function SofaDemoCursor({
  cursor,
}: {
  cursor: NonNullable<SofaDemoFrame['cursor']>
}) {
  const scale = cursor.pressed ? 0.88 : 1
  return (
    <path
      aria-hidden="true"
      d="M0 0 L0 15 L4 11.5 L6.8 17.5 L9.4 16.3 L6.7 10.5 L11.6 10.5 Z"
      transform={`translate(${cursor.at.x} ${cursor.at.y}) scale(${scale})`}
      opacity={cursor.opacity}
      strokeWidth="1.2"
      strokeLinejoin="round"
      className="fill-foreground pointer-events-none stroke-white"
    />
  )
}
