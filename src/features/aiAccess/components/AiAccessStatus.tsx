import { CircleCheck, CircleSlash, Hourglass } from 'lucide-react'
import { m } from '#/paraglide/messages'
import type { AccessView } from '../accessView'

/** Where the account's request stands: waiting, approved with the attempts left, not approved, ended. */
export function AiAccessStatus(props: {
  view: Exclude<AccessView, { kind: 'none' }>
}) {
  const { view } = props
  const Icon =
    view.kind === 'waiting'
      ? Hourglass
      : view.kind === 'approved'
        ? CircleCheck
        : CircleSlash
  return (
    <p role="status" className="flex items-start gap-2 text-sm text-pretty">
      <Icon
        aria-hidden="true"
        className="text-muted-foreground mt-0.5 size-4 shrink-0"
      />
      <span>
        {view.kind === 'waiting'
          ? m.ai_access_waiting()
          : view.kind === 'approved'
            ? m.ai_access_approved({ left: view.left, granted: view.granted })
            : view.kind === 'rejected'
              ? m.ai_access_rejected()
              : m.ai_access_revoked()}
      </span>
    </p>
  )
}
