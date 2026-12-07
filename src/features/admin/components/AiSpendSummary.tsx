import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { usdOf } from '../aiRequestsView'

/** This month's spend on generations against our cap, and the attempts left in all grants. */
export function AiSpendSummary(props: {
  spend: { microUsd: number; capUsd: number }
  attemptsLeft: number
}) {
  const locale = getLocale()
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
      <div className="bg-card flex flex-col gap-1 rounded-xl border px-4 py-3">
        <dt className="text-muted-foreground text-xs font-medium">
          {m.admin_ai_spend_label()}
        </dt>
        <dd className="text-lg font-semibold tabular-nums">
          {m.admin_ai_spend_value({
            spent: usdOf(props.spend.microUsd, locale),
            cap: props.spend.capUsd,
          })}
        </dd>
      </div>
      <div className="bg-card flex flex-col gap-1 rounded-xl border px-4 py-3">
        <dt className="text-muted-foreground text-xs font-medium">
          {m.admin_ai_left_label()}
        </dt>
        <dd className="text-lg font-semibold tabular-nums">
          {props.attemptsLeft}
        </dd>
      </div>
    </dl>
  )
}
