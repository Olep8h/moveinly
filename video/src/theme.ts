// The app's colours (`docs/DESIGN.md`, the editor canvas's `src/features/editor/theme.ts`).
export const COLORS = {
  /** The warm paper canvas. */
  ground: '#f6f5f4',
  card: '#ffffff',
  ink: 'rgba(0, 0, 0, 0.95)',
  inkSoft: 'rgba(0, 0, 0, 0.6)',
  body: '#615d59',
  hairline: 'rgba(0, 0, 0, 0.08)',
  /** The interface blue: selection, actions, blue text. */
  accent: '#0066c0',
  accentTint: '#e6f3fe',
  wall: '#111111',
  railing: '#8a8782',
  room: '#ffffff',
  outdoor: '#ecebe8',
  itemOutline: 'rgba(0, 0, 0, 0.35)',
  label: 'rgba(0, 0, 0, 0.6)',
  /** A warning on the plan (the canvas's clash red) and in text (`--destructive`). */
  clash: '#e32d14',
  clashFill: 'rgba(227, 45, 20, 0.12)',
  danger: '#c4260f',
  dangerTint: '#fdecea',
  /**
   * "Fits": the app's verdict is blue, like the home page's sofa (`VerdictPill`), not green
   * (README, "Decisions"). One line to change.
   */
  verdictOk: '#0066c0',
  grid: 'rgba(0, 0, 0, 0.04)',
} as const

/** Floating UI (a dialog, a card in the air) is the only thing with a shadow. */
export const FLOAT_SHADOW =
  '0 24px 48px rgba(15, 15, 15, 0.12), 0 4px 12px rgba(15, 15, 15, 0.06)'
