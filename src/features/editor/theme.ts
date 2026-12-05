// Colours of the plan canvas. Konva draws on a <canvas>, so these cannot come from CSS classes.
// They follow docs/DESIGN.md ("Editor canvas").

/**
 * The blue of "selected or being edited": the same value as `--primary` in `src/styles.css`, so
 * the handles and labels laid over the canvas match what it draws (a test holds the two equal).
 */
export const ACCENT = '#0066c0'
/** `ACCENT` at an alpha, for fills. */
const accentAt = (alpha: number) => `rgba(0, 102, 192, ${alpha})`

export const canvasTheme = {
  /** Drawing surface: the warm page canvas. */
  background: '#f6f5f4',
  gridMinor: 'rgba(0, 0, 0, 0.04)',
  gridMajor: 'rgba(0, 0, 0, 0.08)',
  /** The plan origin axes, slightly stronger than major grid lines. */
  gridOrigin: 'rgba(0, 0, 0, 0.16)',

  wall: '#111111',
  /** A railing of a balcony or terrace: clearly lighter than a wall. */
  railing: '#8a8782',
  /** The floor of a balcony, loggia or terrace: off-white, so it reads as outside the flat. */
  outdoorFill: '#ecebe8',
  roomFill: '#ffffff',
  /** Room fills while a plan image is shown: see-through, so the image can be traced. */
  roomFillOverImage: 'rgba(255, 255, 255, 0.5)',
  selectedRoomFillOverImage: 'rgba(230, 243, 254, 0.6)',
  /** Blue means "selected or being edited". */
  accent: ACCENT,
  selectedRoomFill: '#e6f3fe',
  draftFill: accentAt(0.08),
  /** Something to look at that is not an error: an item in the way of a door. */
  warning: '#b86e00',
  /** A draft that cannot become a room yet (its walls cross). */
  invalid: '#e32d14',

  /** A catalogue product shown where it would stand (its ghost): the accent, lightly filled. */
  ghostStroke: ACCENT,
  ghostFill: accentAt(0.12),
  /** What the ghost would clash with: walls, furniture, a door's swing, a window's front. */
  ghostClash: '#e32d14',
  ghostClashFill: 'rgba(227, 45, 20, 0.12)',

  /** Outline of a furniture item: enough to separate it from a white room. */
  itemOutline: 'rgba(0, 0, 0, 0.35)',
  /** Dashed over a taller piece: the outline of a piece hidden whole under it. */
  hiddenItemOutline: 'rgba(0, 0, 0, 0.6)',

  labelStrong: 'rgba(0, 0, 0, 0.95)',
  /** Behind a room caption that lies over furniture. */
  captionBacking: 'rgba(255, 255, 255, 0.85)',
  label: 'rgba(0, 0, 0, 0.6)',
  fontFamily:
    "'Inter Variable', 'Inter Fallback', ui-sans-serif, system-ui, sans-serif",
} as const
