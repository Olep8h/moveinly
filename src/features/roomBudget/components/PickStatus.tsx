import { StatusIcon } from '#/features/catalogue/components/StatusIcon'
import { STATUS_TEXT } from '#/features/catalogue/statusStyle'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { FitStatus } from '#/domain'

const TEXT: Record<Exclude<FitStatus, 'no'> | 'blocked', () => string> = {
  fits: m.catalogue_status_fits_plain,
  snug: m.catalogue_status_snug_plain,
  unknown: m.catalogue_status_unknown_size,
  blocked: m.room_budget_no_longer_fits,
}

/** How a pick fits its place, with the finder's marks; "No longer fits" for one that stopped standing. */
export function PickStatus(props: {
  status: Exclude<FitStatus, 'no'> | 'blocked'
}) {
  const fit: FitStatus = props.status === 'blocked' ? 'no' : props.status
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs font-medium',
        STATUS_TEXT[fit],
      )}
    >
      <StatusIcon status={fit} />
      {TEXT[props.status]()}
    </span>
  )
}
