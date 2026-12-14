import { AbsoluteFill } from 'remotion'
import { COLORS } from '../theme'
import type { ReactNode } from 'react'
import { FONT_FAMILY } from '../fonts'

/** The warm paper canvas every scene stands on, in Inter. */
export function Ground(props: { children?: ReactNode }) {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.ground,
        fontFamily: FONT_FAMILY,
        color: COLORS.ink,
        fontFeatureSettings: '"lnum", "tnum"',
      }}
    >
      {props.children}
    </AbsoluteFill>
  )
}
