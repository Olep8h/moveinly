/** What an empty place is: a project with nothing drawn, a list with nothing on it, a search with no result. */
export type EmptyPictureKind = 'plan' | 'list' | 'search'

const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const
const DASHED = { ...LINE, strokeWidth: 1.25, strokeDasharray: '3 3' } as const

/** Each drawing in a 56 × 36 box, in the plan's own language: walls, a footprint, sizes. */
function Drawing({ kind }: { kind: EmptyPictureKind }) {
  switch (kind) {
    case 'plan':
      // An empty room, and where a sofa could stand.
      return (
        <>
          <rect
            x="4"
            y="3"
            width="48"
            height="30"
            rx="1.5"
            {...LINE}
            strokeWidth={2.5}
          />
          <rect x="16" y="9" width="24" height="9" rx="2" {...DASHED} />
        </>
      )
    case 'list':
      // A list with nothing ticked and nothing written.
      return (
        <>
          <rect x="12" y="2" width="32" height="32" rx="3" {...LINE} />
          {[11, 19, 27].map((y) => (
            <g key={y}>
              <rect
                x="17"
                y={y - 2.5}
                width="5"
                height="5"
                rx="1"
                {...LINE}
                strokeWidth={1.25}
              />
              <path d={`M26 ${y}h12`} {...DASHED} />
            </g>
          ))}
        </>
      )
    case 'search':
      // A place that is still empty, under the glass.
      return (
        <>
          <rect x="6" y="6" width="26" height="16" rx="2" {...DASHED} />
          <circle cx="33" cy="17" r="8" {...LINE} />
          <path d="M39 23l7 7" {...LINE} strokeWidth={2.5} />
        </>
      )
  }
}

/**
 * The picture of an empty place (A6), in the logo's way like `EmptyMark`: a small line drawing in
 * the logo's blue over the logo's dimension line. It comes in once (the line extends, the drawing
 * rises), with transform and opacity only, and stands still under reduced motion. Decorative.
 */
export function EmptyPicture({ kind }: { kind: EmptyPictureKind }) {
  return (
    <span
      aria-hidden="true"
      data-empty-picture={kind}
      className="text-brand flex flex-col items-center gap-1.5"
    >
      <svg
        viewBox="0 0 56 36"
        width="56"
        height="36"
        focusable="false"
        className="motion-safe:animate-empty-in"
      >
        <Drawing kind={kind} />
      </svg>
      <svg
        viewBox="0 0 40 10"
        width="40"
        height="10"
        focusable="false"
        className="origin-center motion-safe:animate-empty-extend"
      >
        <path
          d="M0 0h3v10H0zM37 0h3v10h-3zM3 3.75h34v2.5H3z"
          fill="currentColor"
        />
      </svg>
    </span>
  )
}
