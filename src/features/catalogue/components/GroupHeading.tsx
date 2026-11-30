import { cn } from '#/lib/utils'
import { STATUS_TEXT, groupTitle } from '../statusStyle'
import { StatusIcon } from './StatusIcon'
import type { FitStatus } from '#/domain'

/** "Fits · 3": the name of a group of products, with its mark and how many it holds. */
export function GroupHeading(props: {
  status: FitStatus
  count: number
  id?: string
}) {
  return (
    <h3
      id={props.id}
      className={cn(
        'mx-2 mt-3 mb-1.5 flex items-center gap-1.5 text-xs font-semibold',
        STATUS_TEXT[props.status],
      )}
    >
      <StatusIcon status={props.status} />
      {`${groupTitle(props.status)} · ${props.count}`}
    </h3>
  )
}
