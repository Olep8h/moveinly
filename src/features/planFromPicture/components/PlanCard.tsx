import { useId } from 'react'
import { ScanLine } from 'lucide-react'
import { m } from '#/paraglide/messages'
import { PlanCardBody } from './PlanCardBody'
import type { ChooseError } from '../flow'
import type { usePlanCard } from '../usePlanCard'

/**
 * "Start from your plan (beta)": the drop zone and the attempts left when the account has
 * access; otherwise where its access stands, in S1's words (asking for it, waiting, not
 * approved, ended, no attempts left, the address not confirmed).
 */
export function PlanCard(props: {
  card: ReturnType<typeof usePlanCard>
  isOpening: boolean
  error: ChooseError | null
  onFile: (file: File) => void
}) {
  const titleId = useId()
  const { view, ask } = props.card
  return (
    <section
      aria-labelledby={titleId}
      aria-busy={view.kind === 'loading' || undefined}
      className="bg-card border-primary/40 flex flex-col gap-4 rounded-xl border p-5"
    >
      <div className="flex items-center gap-2">
        <ScanLine aria-hidden="true" className="text-primary size-5" />
        <h2 id={titleId} className="font-semibold">
          {m.picture_plan_title()}
        </h2>
        <span className="bg-secondary text-secondary-foreground rounded-full px-2 py-0.5 text-xs font-medium">
          {m.picture_beta()}
        </span>
      </div>
      <PlanCardBody
        view={view}
        ask={ask}
        retry={props.card.retry}
        isOpening={props.isOpening}
        error={props.error}
        onFile={props.onFile}
      />
    </section>
  )
}
