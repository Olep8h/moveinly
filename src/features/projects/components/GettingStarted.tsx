import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { GETTING_STARTED_STEPS } from '../gettingStarted'
import { StepCircle } from './StepCircle'
import type { GettingStartedStep, GettingStartedTicks } from '../gettingStarted'

const LABEL: Record<GettingStartedStep, () => string> = {
  style: m.getting_started_style,
  project: m.getting_started_project,
  item: m.getting_started_item,
  product: m.getting_started_product,
  catalogue: m.getting_started_catalogue,
}

const NEXT_LINK =
  'bg-secondary hover:bg-secondary/80 focus-visible:ring-ring flex min-h-11 items-center gap-3 rounded-lg p-2 outline-none focus-visible:ring-2'

/** The next step's row: its circle, its name, and "Next". */
const nextContent = (label: string) => (
  <>
    <StepCircle done={false} next />
    <span className="text-sm font-semibold">{label}</span>
    <span className="text-primary ml-auto text-[13px]">
      {m.getting_started_next()}
    </span>
  </>
)

/**
 * "Getting started": the five steps after the first sign-in, each ticked by what was done. The
 * next one is a link (the quiz, or the editor: it opens the latest project, or makes the first).
 * In the editor (`inEditor`) a step done on the plan is a button that goes back to the plan
 * instead, and the quiz comes back to the project.
 */
export function GettingStarted(props: {
  ticks: GettingStartedTicks
  next: GettingStartedStep | null
  onDismiss: () => void
  inEditor?: {
    /** The editor's own path, where the quiz comes back to. */
    here: string
    /** A step done on the plan: the list closes and the plan has the focus. */
    onPlanStep: () => void
  }
}) {
  const titleId = useId()
  const { ticks } = props
  const count = GETTING_STARTED_STEPS.length

  return (
    <aside
      aria-labelledby={titleId}
      className="bg-card flex min-w-0 flex-[1_1_280px] flex-col gap-3.5 rounded-xl border p-5"
    >
      <div className="flex items-center justify-between gap-2">
        {/* Focusable from a script: where the list in the editor opens when no step is next. */}
        <h2 id={titleId} tabIndex={-1} className="font-semibold outline-none">
          {m.getting_started_title()}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label={m.getting_started_hide()}
          onClick={props.onDismiss}
        >
          <X className="text-muted-foreground" />
        </Button>
      </div>
      <div
        role="progressbar"
        aria-label={m.getting_started_progress()}
        aria-valuemin={0}
        aria-valuemax={count}
        aria-valuenow={ticks.done}
        aria-valuetext={m.getting_started_progress_value({
          done: ticks.done,
          count,
        })}
        className="bg-foreground/6 h-1.5 overflow-hidden rounded-full"
      >
        <div
          className="bg-primary h-full origin-left rounded-full transition-transform duration-200"
          style={{ transform: `scaleX(${ticks.done / count})` }}
        />
      </div>
      <ul className="flex flex-col gap-1">
        {GETTING_STARTED_STEPS.map((step) => {
          const done = ticks[step]
          const label = LABEL[step]()
          if (step === props.next)
            return (
              <li key={step}>
                {step === 'style' ? (
                  <Link
                    to="/style"
                    search={{ next: props.inEditor?.here ?? '/projects' }}
                    data-next-step
                    className={NEXT_LINK}
                  >
                    {nextContent(label)}
                  </Link>
                ) : props.inEditor ? (
                  <button
                    type="button"
                    onClick={props.inEditor.onPlanStep}
                    data-next-step
                    className={cn(NEXT_LINK, 'w-full text-left')}
                  >
                    {nextContent(label)}
                  </button>
                ) : (
                  <Link to="/editor" data-next-step className={NEXT_LINK}>
                    {nextContent(label)}
                  </Link>
                )}
              </li>
            )
          return (
            <li
              key={step}
              className={
                done
                  ? 'text-muted-foreground flex items-center gap-3 p-2'
                  : 'flex items-center gap-3 p-2'
              }
            >
              <StepCircle done={done} next={false} />
              <span className={done ? 'text-sm line-through' : 'text-sm'}>
                {label}
              </span>
              {done && (
                <span className="sr-only">{m.getting_started_done()}</span>
              )}
            </li>
          )
        })}
      </ul>
      {props.next === null && (
        <p role="status" className="text-muted-foreground text-sm">
          {m.getting_started_all_done()}
        </p>
      )}
    </aside>
  )
}
