import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { Button, buttonVariants } from '#/components/ui/button'
import { ProjectSummary } from '#/features/projects/components/ProjectSummary'
import { timeAgo } from '#/features/projects/timeAgo'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { StoredProject } from '#/features/projects/repository'

const ANSWER = 'h-11 w-full text-[15px]'

/**
 * Signing out while some projects have not reached the account: names them, each with its plan
 * and its last change, and offers to stay signed in (the default), to try again, or to sign out
 * and keep them here.
 */
export function SignOutDialog(props: {
  unsent: StoredProject[] | null
  /** When they were named. */
  now: number
  isBusy: boolean
  onTryAgain: () => void
  onKeep: () => void
  onStay: () => void
}) {
  const locale = getLocale()
  return (
    <AlertDialog
      open={props.unsent !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) props.onStay()
      }}
    >
      <AlertDialogContent className="sm:max-w-[480px]">
        <AlertDialogTitle>{m.account_unsent_title()}</AlertDialogTitle>
        <AlertDialogDescription>
          {m.account_unsent_text()}
        </AlertDialogDescription>
        <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto">
          {props.unsent?.map((project) => (
            <li
              key={project.id}
              className="flex items-center rounded-lg border p-2.5"
            >
              <ProjectSummary
                project={project}
                note={m.account_unsent_changed({
                  when: timeAgo(project.updatedAt, props.now, locale),
                })}
                noteClassName="text-snug"
              />
            </li>
          ))}
        </ul>
        <div className="mt-1 flex flex-col gap-2">
          {/* An alert dialog puts the first focus here: the safe answer. */}
          <AlertDialogCancel
            className={cn(
              buttonVariants(),
              ANSWER,
              'border-transparent font-semibold shadow-none',
            )}
          >
            {m.account_unsent_stay()}
          </AlertDialogCancel>
          <Button
            variant="secondary"
            className={cn(ANSWER, 'text-foreground')}
            disabled={props.isBusy}
            onClick={props.onTryAgain}
          >
            {m.account_unsent_try_again()}
          </Button>
          <Button
            variant="outline"
            className={cn(ANSWER, 'bg-card shadow-none')}
            disabled={props.isBusy}
            onClick={props.onKeep}
          >
            {m.account_unsent_keep()}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
