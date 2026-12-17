import { Disclosure } from '#/components/disclosure/Disclosure'

/** Numbered steps to read at a glance, each with its how folded under it. */
export function StepList(props: {
  steps: ReadonlyArray<readonly [step: string, how: string]>
}) {
  return (
    <ol className="divide-y border-y">
      {props.steps.map(([step, how], index) => (
        <li key={step} className="flex gap-3">
          <span
            aria-hidden="true"
            className="bg-secondary text-secondary-foreground mt-2.5 grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums"
          >
            {index + 1}
          </span>
          <Disclosure label={step} className="min-w-0 flex-1">
            <p>{how}</p>
          </Disclosure>
        </li>
      ))}
    </ol>
  )
}
