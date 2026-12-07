import { Link } from '@tanstack/react-router'
import { ScanLine } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/**
 * On the projects page: a reading this browser started is finished (or still running) and waits
 * to be checked, also after the tab was closed. Its picture is kept here until the draft is used.
 */
export function DraftWaitingNote(props: {
  draft: { id: string; state: 'running' | 'done' }
}) {
  const isDone = props.draft.state === 'done'
  return (
    <section
      aria-label={isDone ? m.picture_ready_title() : m.picture_running_title()}
      className="bg-secondary text-secondary-foreground flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-4 py-3"
    >
      <ScanLine aria-hidden="true" className="size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {isDone ? m.picture_ready_title() : m.picture_running_title()}
        </p>
        <p className="text-sm text-pretty">
          {isDone ? m.picture_ready_text() : m.picture_running_text()}
        </p>
      </div>
      <Button asChild size="sm">
        <Link to="/projects/new" search={{ draft: props.draft.id }}>
          {isDone ? m.picture_check_draft() : m.picture_watch_reading()}
        </Link>
      </Button>
    </section>
  )
}
