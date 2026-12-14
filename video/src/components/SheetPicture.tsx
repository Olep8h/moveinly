import { BrochureSheet } from './BrochureSheet'
import type { MmBox } from '../layout/views'
import type { Locale } from '../text/messages'
import type { CSSProperties } from 'react'

/** The brochure sheet as a picture: the part `area` of it (plan millimetres) in a box of pixels. */
export function SheetPicture(props: {
  locale: Locale
  area: MmBox
  width: number
  height: number
  style?: CSSProperties
}) {
  const { area } = props
  return (
    <svg
      width={props.width}
      height={props.height}
      viewBox={`${area.minX} ${area.minY} ${area.maxX - area.minX} ${area.maxY - area.minY}`}
      preserveAspectRatio="xMidYMid slice"
      style={{ display: 'block', ...props.style }}
    >
      <BrochureSheet locale={props.locale} />
    </svg>
  )
}
