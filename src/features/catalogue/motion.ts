/**
 * The catalogue's motion, in Motion's units (seconds, cubic-bezier points). The same values are the
 * theme tokens `--duration-fast|base|slow` and `--ease-enter|move` in `src/styles.css` (a test keeps
 * them equal), so CSS transitions and Motion move alike.
 */
export const MOTION = {
  fast: 0.15,
  base: 0.2,
  slow: 0.25,
  /** Something arriving: quick out, soft landing. */
  enter: [0.2, 0.8, 0.2, 1],
  /** Something moving from one place to another. */
  move: [0.4, 0, 0.2, 1],
} as const satisfies Record<string, number | readonly number[]>
