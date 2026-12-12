import { COLORS } from '../theme'

/** A product's name and price landed on its piece, like the home page's tag on the sofa (frame pixels). */
export function ProductTag(props: {
  text: string
  x: number
  y: number
  landed: number
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left: props.x,
        top: props.y,
        translate: `-50% ${-50 - (1 - props.landed) * 40}%`,
        scale: String(0.92 + 0.08 * props.landed),
        opacity: Math.min(1, props.landed * 2),
        padding: '12px 24px',
        borderRadius: 999,
        backgroundColor: COLORS.card,
        border: `3px solid ${COLORS.accent}`,
        color: COLORS.accent,
        fontSize: 28,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        boxShadow: '0 10px 24px rgba(15, 15, 15, 0.12)',
      }}
    >
      {props.text}
    </div>
  )
}
