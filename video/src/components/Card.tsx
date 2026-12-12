import { COLORS, FLOAT_SHADOW } from '../theme'
import type { CSSProperties, ReactNode } from 'react'

/** A white card with a hairline, like the app's panels; `floating` adds the shadow of a dialog. */
export function Card(props: {
  children: ReactNode
  floating?: boolean
  style?: CSSProperties
}) {
  return (
    <div
      style={{
        backgroundColor: COLORS.card,
        borderRadius: 24,
        border: `2px solid ${COLORS.hairline}`,
        boxShadow: props.floating ? FLOAT_SHADOW : undefined,
        ...props.style,
      }}
    >
      {props.children}
    </div>
  )
}
