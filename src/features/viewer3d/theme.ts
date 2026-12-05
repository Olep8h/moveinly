// Colours of the 3D view. They follow docs/DESIGN.md like the 2D canvas does:
// a warm paper background, white floors, and furniture in the colours it has on the plan.
export const viewerTheme = {
  background: '#f6f5f4',
  floor: '#ffffff',
  outdoorFloor: '#ecebe8',
  /** Walls are light in 3D: dark ones would hide what stands behind them. */
  wall: '#f3f1ed',
  column: '#dedad4',
  /** Seen only from inside, while walking. */
  ceiling: '#ffffff',
  railing: '#8a8782',
  glass: '#8fc3ee',
  /** Outlines of solids, so that walls of the same colour can be told apart. */
  edge: '#8a8782',
} as const
