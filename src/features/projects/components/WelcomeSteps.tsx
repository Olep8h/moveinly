import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { ReactNode } from 'react'

/** The six steps in small; the first two (style, account) are where a person starts. */
const STEPS: ReadonlyArray<{ label: () => string; icon: ReactNode }> = [
  {
    label: m.welcome_step_style,
    icon: (
      <>
        <rect x="3" y="3" width="8" height="8" rx="2" />
        <rect x="13" y="3" width="8" height="8" rx="2" />
        <rect x="3" y="13" width="8" height="8" rx="2" />
        <path d="M14 17l2 2 4-4" />
      </>
    ),
  },
  {
    label: m.welcome_step_account,
    icon: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1-5 15-5 16 0" />
      </>
    ),
  },
  {
    label: m.welcome_step_plan,
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="1" />
        <path d="M12 3v9M3 12h6" />
      </>
    ),
  },
  {
    label: m.welcome_step_furniture,
    icon: (
      <>
        <rect x="3" y="9" width="18" height="8" rx="2" />
        <path d="M5 17v3M19 17v3M6 9V6h12v3" />
      </>
    ),
  },
  {
    label: m.welcome_step_product,
    icon: (
      <>
        <path d="M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1" />
        <path d="M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1" />
      </>
    ),
  },
  {
    label: m.welcome_step_catalogue,
    icon: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-4-4" />
      </>
    ),
  },
]

/** How many of the steps, from the first, are where to start. */
const START_STEPS = 2

/** The way through the product as a strip of six icons: three to a row on a narrow screen. */
export function WelcomeSteps() {
  return (
    <ol
      aria-label={m.welcome_steps_label()}
      className="bg-card grid w-full grid-cols-3 gap-x-2 gap-y-5 rounded-xl border p-5 sm:grid-cols-6"
    >
      {STEPS.map(({ label, icon }, index) => {
        const isStart = index < START_STEPS
        return (
          <li key={index} className="flex flex-col items-center gap-2">
            <span
              className={cn(
                'flex size-12 items-center justify-center rounded-xl',
                isStart
                  ? 'bg-secondary text-primary'
                  : 'bg-accent text-muted-foreground',
              )}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                {icon}
              </svg>
            </span>
            <span className="text-[13px] font-medium">
              {label()}
              {isStart && (
                <span className="sr-only"> ({m.welcome_start_here()})</span>
              )}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
