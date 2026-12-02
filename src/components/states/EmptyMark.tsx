import type { LucideIcon } from 'lucide-react'

/**
 * The picture of an empty place, in the logo's way: an icon in the logo's blue over the logo's
 * dimension line (a bar between two upright ticks). Decorative.
 */
export function EmptyMark({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span
      aria-hidden="true"
      className="text-brand flex flex-col items-center gap-1.5"
    >
      <Icon className="size-7" strokeWidth={1.75} />
      <svg viewBox="0 0 40 10" width="40" height="10" focusable="false">
        <path
          d="M0 0h3v10H0zM37 0h3v10h-3zM3 3.75h34v2.5H3z"
          fill="currentColor"
        />
      </svg>
    </span>
  )
}
