import { m } from '#/paraglide/messages'

/** Step 6: products from the catalogue that fit the place, and one's outline on the plan. */
export function CataloguePicture() {
  return (
    <svg
      viewBox="0 0 360 240"
      role="img"
      aria-label={m.home_picture_catalogue()}
      className="block h-auto w-full"
    >
      <rect
        x="20"
        y="20"
        width="150"
        height="200"
        strokeWidth="6"
        className="fill-card stroke-foreground/85"
      />
      <rect
        x="40"
        y="30"
        width="110"
        height="46"
        rx="6"
        fill="none"
        strokeWidth="2.5"
        strokeDasharray="6 4"
        className="stroke-primary"
      />
      <rect
        x="190"
        y="24"
        width="150"
        height="50"
        rx="8"
        strokeWidth="2"
        className="fill-card stroke-primary"
      />
      <text
        x="202"
        y="45"
        fontSize="12"
        fontWeight="600"
        className="fill-foreground"
      >
        Sofa Lido
      </text>
      <text x="202" y="63" fontSize="10" className="fill-fit">
        {m.catalogue_status_fits_plain()} · 4 cm
      </text>
      <rect
        x="190"
        y="84"
        width="150"
        height="50"
        rx="8"
        className="fill-card stroke-foreground/15"
      />
      <text
        x="202"
        y="105"
        fontSize="12"
        fontWeight="600"
        className="fill-foreground"
      >
        Sofa Nord
      </text>
      <text x="202" y="123" fontSize="10" className="fill-snug">
        {m.catalogue_status_snug_plain()} · 1 cm
      </text>
    </svg>
  )
}
