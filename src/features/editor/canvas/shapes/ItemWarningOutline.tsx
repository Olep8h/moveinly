import { useRef } from 'react'
import { Line } from 'react-konva'
import { useFadeIn } from '../useItemMotion'
import type Konva from 'konva'

/**
 * The dashed outline of a piece that overlaps something or stands in a door's or window's way. It
 * fades in when the warning starts (A3), over the piece's own outline.
 */
export function ItemWarningOutline(props: { points: number[]; color: string }) {
  const ref = useRef<Konva.Line>(null)
  useFadeIn(ref)
  return (
    <Line
      ref={ref}
      points={props.points}
      closed
      stroke={props.color}
      strokeWidth={2}
      dash={[5, 3]}
    />
  )
}
