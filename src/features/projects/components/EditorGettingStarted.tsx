import { ListChecks } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '#/components/ui/popover'
import { m } from '#/paraglide/messages'
import { GETTING_STARTED_STEPS } from '../gettingStarted'
import { useEditorGettingStarted } from '../useEditorGettingStarted'
import { GettingStarted } from './GettingStarted'
import { GettingStartedButtonSkeleton } from './GettingStartedButtonSkeleton'
import type { SessionUser } from '#/features/account/session'
import type { ProjectRepository } from '../repository'

/**
 * "Getting started 2/5" in the editor's header: the projects page's list in a popover, its count
 * following the plan. Not there once the list is hidden or all five steps are done (an open list
 * stays until it is closed). Escape closes it, and the focus goes back.
 */
export function EditorGettingStarted(props: {
  user: SessionUser
  repository: ProjectRepository
  projectId: string
  afterHide: () => void
}) {
  const start = useEditorGettingStarted(
    props.user,
    props.repository,
    props.projectId,
    props.afterHide,
  )
  if (start.isLoading) return <GettingStartedButtonSkeleton />
  if (!start.isShown) return null
  const done = start.ticks.done
  const count = GETTING_STARTED_STEPS.length

  return (
    <Popover open={start.isOpen} onOpenChange={start.setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          // The name holds what is in sight ("1/5" alone under 1280 px), with the space between the
          // two as on screen (WCAG 2.5.3); the title says what it counts.
          aria-label={`${m.getting_started_title()} ${done}/${count}`}
          title={m.getting_started_button({ done, count })}
        >
          <ListChecks aria-hidden="true" />
          {/* Under 1280 px only the count: the header has no room for the words. */}
          <span className="hidden xl:inline">{m.getting_started_title()}</span>{' '}
          <span className="text-muted-foreground tabular-nums">
            {done}/{count}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={m.getting_started_title()}
        className="w-80 rounded-xl border-0 bg-transparent p-0 shadow-lg"
        onClick={start.onContentClick}
        onOpenAutoFocus={start.onOpenAutoFocus}
        onCloseAutoFocus={start.onCloseAutoFocus}
      >
        <GettingStarted
          ticks={start.ticks}
          next={start.next}
          onDismiss={start.hide}
          inEditor={start.inEditor}
        />
      </PopoverContent>
    </Popover>
  )
}
