import { m } from '#/paraglide/messages'

/** Step 3: the plan of a flat, three rooms. */
export function PlanPicture() {
  return (
    <svg
      viewBox="0 0 360 240"
      role="img"
      aria-label={m.home_picture_plan()}
      className="block h-auto w-full"
    >
      <rect
        x="20"
        y="20"
        width="320"
        height="200"
        strokeWidth="8"
        className="fill-card stroke-foreground/85"
      />
      <path
        d="M190 20 V130 M190 165 V220 M20 120 H120 M150 120 H190"
        strokeWidth="6"
        className="stroke-foreground/85"
      />
      <g className="home-label">
        <text
          x="105"
          y="75"
          fontSize="12"
          textAnchor="middle"
          className="fill-muted-foreground"
        >
          {m.editor_category_bedroom()}
        </text>
      </g>
      <g className="home-label">
        <text
          x="265"
          y="120"
          fontSize="12"
          textAnchor="middle"
          className="fill-muted-foreground"
        >
          {m.editor_category_living()}
        </text>
      </g>
    </svg>
  )
}
