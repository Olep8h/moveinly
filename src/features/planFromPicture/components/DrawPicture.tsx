const WALL = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 3,
  strokeLinecap: 'square',
  strokeLinejoin: 'miter',
} as const

/**
 * The picture on "Draw it yourself", so the card stands as tall as the plan card without looking
 * empty: a plan on the editor's grid, two rooms drawn and a third wall being drawn to a corner,
 * with its length on a dimension line. In the way of `EmptyPicture`: lines only, the walls in the
 * muted ink and what is being drawn in the logo's blue. Still, and decorative.
 */
export function DrawPicture() {
  return (
    <div
      aria-hidden="true"
      data-testid="draw-picture"
      className="bg-background flex min-h-32 flex-1 items-center justify-center rounded-xl border bg-[radial-gradient(circle,var(--color-border)_1px,transparent_1px)] bg-size-[12px_12px] px-4 py-5"
    >
      <svg
        viewBox="0 0 168 96"
        width="168"
        height="96"
        focusable="false"
        className="max-w-full"
      >
        <g className="text-muted-foreground">
          {/* Two rooms side by side, sharing a wall, with a door gap in it. */}
          <path d="M8 8H96V58H8Z" {...WALL} />
          <path d="M96 8H148V58" {...WALL} />
          <path d="M96 58V44M96 30V8" {...WALL} strokeWidth={2} />
          <path
            d="M96 30A14 14 0 0 1 110 44"
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
            strokeDasharray="2 2"
          />
        </g>
        <g className="text-brand">
          {/* The wall being drawn, from the last corner to where the pointer is. */}
          <path d="M148 58H112" {...WALL} />
          <path
            d="M112 58H96"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
          <circle cx="148" cy="58" r="3.5" fill="currentColor" />
          <circle
            cx="112"
            cy="58"
            r="4"
            fill="var(--color-background)"
            stroke="currentColor"
            strokeWidth={2}
          />
          {/* Its length, on a dimension line like the logo's. */}
          <path
            d="M112 74V82M148 74V82M112 78H148"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
          />
        </g>
      </svg>
    </div>
  )
}
