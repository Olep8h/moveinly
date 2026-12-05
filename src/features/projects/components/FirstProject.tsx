import { m } from '#/paraglide/messages'

/** Each piece comes in after the one before; the plan stays furnished. Nothing moves under reduced motion. */
const FURNISH =
  'motion-safe:animate-[furnish_var(--duration-reveal)_var(--ease-enter)_both]'

/** The projects page with no project yet: one big way to start, and an empty plan being furnished. */
export function FirstProject(props: {
  disabled: boolean
  onCreate: () => void
}) {
  return (
    <button
      type="button"
      disabled={props.disabled}
      onClick={props.onCreate}
      className="bg-card border-primary/45 hover:border-primary focus-visible:ring-ring group flex w-full flex-col items-center gap-5 rounded-xl border border-dashed px-6 py-10 transition-colors outline-none focus-visible:ring-2 disabled:opacity-60"
    >
      <svg
        viewBox="0 0 320 180"
        aria-hidden="true"
        className="aspect-[16/9] w-full max-w-[360px]"
      >
        <rect
          x="14"
          y="14"
          width="292"
          height="152"
          strokeWidth="7"
          className="fill-card stroke-foreground/85"
        />
        <path
          d="M170 14 V100 M170 130 V166 M14 96 H100 M128 96 H170"
          strokeWidth="5"
          className="stroke-foreground/85"
        />
        <rect
          x="190"
          y="22"
          width="100"
          height="40"
          rx="5"
          fill="#fbc1b8"
          className={`stroke-foreground/20 ${FURNISH} [animation-delay:300ms]`}
        />
        <rect
          x="24"
          y="24"
          width="64"
          height="56"
          rx="5"
          fill="#cfdbe8"
          className={`stroke-foreground/20 ${FURNISH} [animation-delay:700ms]`}
        />
        <circle
          cx="236"
          cy="120"
          r="22"
          fill="#f0e4c8"
          className={`stroke-foreground/20 ${FURNISH} [animation-delay:1100ms]`}
        />
      </svg>
      <span className="bg-primary text-primary-foreground group-hover:bg-primary/90 rounded-lg px-5.5 py-3.5 text-base font-semibold">
        {m.projects_first_project()}
      </span>
    </button>
  )
}
