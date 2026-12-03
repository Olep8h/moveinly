import { Inbox } from 'lucide-react'
import { EmptyState } from '#/components/states/EmptyState'
import { ErrorState } from '#/components/states/ErrorState'
import { m } from '#/paraglide/messages'
import { FeedbackListSkeleton } from './FeedbackListSkeleton'
import { FeedbackTable } from './FeedbackTable'
import type { AdminSearch } from '../adminSearch'
import type { AdminFeedback } from '../remote'

/** The owner's messages for the filter: loading, could not load, none, or the table. */
export function FeedbackList(props: {
  filter: AdminSearch
  rows: readonly AdminFeedback[] | undefined
  /** Where the server's list stopped, when it did. */
  limit: number | null
  error: Error | null
  onRetry: () => void
  onMarkDone: (id: string) => void
  /** "Mark done" the server refused: the row is back as it was. */
  doneFailed: boolean
  /** Marked done just now. */
  doneJustNow: boolean
}) {
  const { rows, filter } = props
  const isUnfiltered =
    filter.topic === undefined &&
    filter.country === undefined &&
    filter.state === 'new'
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="sr-only">
        {props.doneJustNow ? m.admin_marked_done() : ''}
      </p>
      {props.doneFailed && <ErrorState message={m.admin_done_failed()} />}
      {rows === undefined ? (
        props.error ? (
          <ErrorState
            message={m.admin_list_error()}
            onRetry={props.onRetry}
            align="center"
            className="bg-card rounded-xl border px-6 py-8"
          />
        ) : (
          <FeedbackListSkeleton />
        )
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Inbox}
          text={isUnfiltered ? m.admin_list_empty_new() : m.admin_list_empty()}
          className="bg-card rounded-xl border"
        />
      ) : (
        <>
          <FeedbackTable rows={rows} onMarkDone={props.onMarkDone} />
          {props.limit !== null && (
            <p className="text-muted-foreground text-xs">
              {m.admin_list_limit({ count: props.limit })}
            </p>
          )}
        </>
      )}
    </div>
  )
}
