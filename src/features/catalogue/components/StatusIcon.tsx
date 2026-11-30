import { cn } from '#/lib/utils'
import type { FitStatus } from '#/domain'

// Drawn on a 12 × 12 grid: a tick, arrows pressing in, a question mark, a cross.
const PATHS: Record<FitStatus, string> = {
  fits: 'M2.5 6.2l2.3 2.3 4.7-5',
  snug: 'M2 6h8M4 3.5L2 6l2 2.5M8 3.5L10 6 8 8.5',
  unknown: 'M4.6 4.4a1.5 1.5 0 1 1 2 1.4c-.4.2-.6.5-.6.9v.4M6 9.2v.1',
  no: 'M3 3l6 6M9 3l-6 6',
}

/** A fit status's own mark, so that it is never told by colour alone. */
export function StatusIcon(props: { status: FitStatus; className?: string }) {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden="true"
      className={cn('size-3 shrink-0', props.className)}
    >
      <path
        d={PATHS[props.status]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
