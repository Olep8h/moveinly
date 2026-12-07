import { ErrorState } from '#/components/states/ErrorState'
import { AiAccessRequestForm } from '#/features/aiAccess/components/AiAccessRequestForm'
import { AiAccessSkeleton } from '#/features/aiAccess/components/AiAccessSkeleton'
import { m } from '#/paraglide/messages'
import { AccessNote } from './AccessNote'
import { DropZone } from './DropZone'
import type { ChooseError } from '../flow'
import type { PlanCardView } from '../entryView'
import type { usePlanCard } from '../usePlanCard'

/** What the plan card holds for each state of the access. */
export function PlanCardBody(props: {
  view: PlanCardView
  ask: ReturnType<typeof usePlanCard>['ask']
  retry: () => void
  isOpening: boolean
  error: ChooseError | null
  onFile: (file: File) => void
}) {
  const { view, ask } = props
  switch (view.kind) {
    case 'loading':
      return <AiAccessSkeleton />
    case 'error':
      return (
        <ErrorState message={m.ai_access_load_failed()} onRetry={props.retry} />
      )
    case 'none':
      return (
        <>
          <p className="text-muted-foreground text-sm text-pretty">
            {m.ai_access_intro()}
          </p>
          <AiAccessRequestForm
            note={ask.note}
            onNoteChange={ask.setNote}
            tooLong={ask.noteTooLong}
            isSending={ask.isSending}
            failed={ask.sendFailed}
            onSend={ask.send}
          />
        </>
      )
    case 'ready':
      return (
        <>
          <p className="text-muted-foreground text-sm text-pretty">
            {m.picture_plan_text()}
          </p>
          <DropZone
            isOpening={props.isOpening}
            error={props.error}
            onFile={props.onFile}
          />
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span className="font-medium">
              {m.picture_attempts_left({
                left: view.left,
                granted: view.granted,
              })}
            </span>
            <span className="text-muted-foreground text-xs">
              {m.picture_attempt_counts()}
            </span>
          </p>
        </>
      )
    default:
      return <AccessNote view={view} />
  }
}
