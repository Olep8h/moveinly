import { useId } from 'react'
import { ErrorState } from '#/components/states/ErrorState'
import { m } from '#/paraglide/messages'
import { useAiAccess } from '../useAiAccess'
import { AiAccessRequestForm } from './AiAccessRequestForm'
import { AiAccessSkeleton } from './AiAccessSkeleton'
import { AiAccessStatus } from './AiAccessStatus'

/**
 * "Plan from a picture (beta)" on the account page: ask for access with an optional note, then
 * where the request stands. Loading, could not load, not asked yet (the form), or the status.
 */
export function AiAccessSection(props: { userId: string }) {
  const access = useAiAccess(props.userId)
  const titleId = useId()
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3 border-t pt-6"
    >
      <h2 id={titleId} className="font-semibold">
        {m.ai_access_title()}
      </h2>
      <p className="text-muted-foreground text-sm text-pretty">
        {m.ai_access_intro()}
      </p>
      {access.view === undefined ? (
        access.loadFailed ? (
          <ErrorState
            message={m.ai_access_load_failed()}
            onRetry={access.retry}
          />
        ) : (
          <AiAccessSkeleton />
        )
      ) : access.view.kind === 'none' ? (
        <AiAccessRequestForm
          note={access.note}
          onNoteChange={access.setNote}
          tooLong={access.noteTooLong}
          isSending={access.isSending}
          failed={access.sendFailed}
          onSend={access.send}
        />
      ) : (
        <AiAccessStatus view={access.view} />
      )}
    </section>
  )
}
