import { m } from '#/paraglide/messages'

/** Step 4: a sofa of a known width on the plan. */
export function FurniturePicture() {
  return (
    <svg
      viewBox="0 0 360 240"
      role="img"
      aria-label={m.home_picture_furniture()}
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
      <rect
        x="80"
        y="28"
        width="160"
        height="60"
        rx="6"
        fill="#fbc1b8"
        className="stroke-foreground/25"
      />
      <path
        d="M80 102 H240 M80 96 V108 M240 96 V108"
        strokeWidth="2"
        className="stroke-primary"
      />
      <rect
        x="133"
        y="110"
        width="54"
        height="20"
        rx="4"
        className="fill-primary"
      />
      <text
        x="160"
        y="124"
        fontSize="11"
        fontWeight="600"
        textAnchor="middle"
        fill="#fff"
      >
        200 cm
      </text>
      <circle
        cx="170"
        cy="170"
        r="28"
        fill="#f0e4c8"
        className="stroke-foreground/25"
      />
    </svg>
  )
}
