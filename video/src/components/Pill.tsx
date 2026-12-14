import { COLORS } from '../theme'
import type { CSSProperties, ReactNode } from 'react'

/** The app's verdict label: white, a coloured outline and text (`VerdictPill` on the home page). */
export function Pill(props: {
  children: ReactNode
  tone: 'clash' | 'ok' | 'neutral'
  style?: CSSProperties
}) {
  const color =
    props.tone === 'clash'
      ? COLORS.danger
      : props.tone === 'ok'
        ? COLORS.verdictOk
        : COLORS.accent
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12,
        padding: '12px 26px',
        borderRadius: 999,
        backgroundColor: COLORS.card,
        border: `3px solid ${color}`,
        color,
        fontSize: 30,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        boxShadow: '0 8px 20px rgba(15, 15, 15, 0.10)',
        ...props.style,
      }}
    >
      {props.children}
    </div>
  )
}
