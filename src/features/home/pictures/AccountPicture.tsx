import { m } from '#/paraglide/messages'

/** Step 2: one account, on a laptop and a tablet. */
export function AccountPicture() {
  return (
    <svg
      viewBox="0 0 360 240"
      role="img"
      aria-label={m.home_picture_account()}
      className="block h-auto w-full"
    >
      <rect
        x="30"
        y="40"
        width="210"
        height="140"
        rx="10"
        className="fill-background stroke-foreground/15"
        strokeWidth="2"
      />
      <rect x="10" y="180" width="250" height="12" rx="6" fill="#d9d6d2" />
      <rect
        x="270"
        y="80"
        width="76"
        height="120"
        rx="10"
        className="fill-background stroke-foreground/15"
        strokeWidth="2"
      />
      <circle cx="135" cy="100" r="26" className="fill-secondary" />
      <circle cx="135" cy="93" r="9" className="fill-primary" />
      <path d="M117 118c4-12 32-12 36 0" className="fill-primary" />
      <circle cx="308" cy="132" r="14" className="fill-secondary" />
      <circle cx="308" cy="128" r="5" className="fill-primary" />
      <path d="M298 141c2-7 18-7 20 0" className="fill-primary" />
      <path
        d="M244 130 h22"
        strokeWidth="3"
        strokeDasharray="4 4"
        className="stroke-primary"
      />
    </svg>
  )
}
