// Colours of the plan canvas. Konva draws on a <canvas>, so these cannot come from CSS classes.
// They follow docs/DESIGN.md ("Editor canvas").
export const canvasTheme = {
  /** Drawing surface: the warm page canvas. */
  background: '#f6f5f4',
  gridMinor: 'rgba(0, 0, 0, 0.04)',
  gridMajor: 'rgba(0, 0, 0, 0.08)',
  /** The plan origin axes, slightly stronger than major grid lines. */
  gridOrigin: 'rgba(0, 0, 0, 0.16)',
} as const
