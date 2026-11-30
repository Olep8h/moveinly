import { m } from '#/paraglide/messages'

/** Step 1: four room photos, one of them picked. */
export function StylePicture() {
  return (
    <svg
      viewBox="0 0 360 240"
      role="img"
      aria-label={m.home_picture_style()}
      className="block h-auto w-full"
    >
      <rect x="10" y="10" width="165" height="105" rx="12" fill="#e9e2d6" />
      <rect x="185" y="10" width="165" height="105" rx="12" fill="#d7e2dc" />
      <rect x="10" y="125" width="165" height="105" rx="12" fill="#e3d6cf" />
      <rect x="185" y="125" width="165" height="105" rx="12" fill="#cfdbe8" />
      <rect
        x="183"
        y="123"
        width="169"
        height="109"
        rx="14"
        fill="none"
        strokeWidth="4"
        className="stroke-primary"
      />
      <circle cx="334" cy="142" r="13" className="fill-primary" />
      <path
        d="M328 142l4 4 8-8"
        stroke="#fff"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}
