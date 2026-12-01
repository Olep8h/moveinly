import { m } from '#/paraglide/messages'

/** Step 5: a shop's link becomes a product with its size and price. */
export function ProductPicture() {
  return (
    <svg
      viewBox="0 0 360 240"
      role="img"
      aria-label={m.home_picture_product()}
      className="block h-auto w-full"
    >
      <rect
        x="20"
        y="30"
        width="230"
        height="36"
        rx="8"
        className="fill-background stroke-foreground/15"
      />
      <text x="34" y="53" fontSize="12" className="fill-muted-foreground">
        bonami.cz/p/sofa-lido
      </text>
      <rect
        x="110"
        y="90"
        width="230"
        height="120"
        rx="12"
        className="fill-card stroke-foreground/15"
      />
      <rect x="124" y="104" width="92" height="92" rx="8" fill="#e9e2d6" />
      <text
        x="228"
        y="124"
        fontSize="13"
        fontWeight="600"
        className="fill-foreground"
      >
        Sofa Lido
      </text>
      <text x="228" y="144" fontSize="12" className="fill-muted-foreground">
        198 × 92 × 80 cm
      </text>
      <text
        x="228"
        y="176"
        fontSize="15"
        fontWeight="700"
        className="fill-foreground"
      >
        12 990 Kč
      </text>
    </svg>
  )
}
