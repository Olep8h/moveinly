import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { StoredProject } from '#/features/projects/repository'

/**
 * Signing out while some projects have not reached the account: names them, and offers to try
 * again, to sign out and keep them here, or to stay signed in (the default).
 */
export function SignOutDialog(props: {
  unsent: StoredProject[] | null
  isBusy: boolean
  onTryAgain: () => void
  onKeep: () => void
  onStay: () => void
}) {
  return (
    <AlertDialog
      open={props.unsent !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) props.onStay()
      }}
    >
      <AlertDialogContent>
        <AlertDialogTitle>{m.account_unsent_title()}</AlertDialogTitle>
        <AlertDialogDescription>
          {m.account_unsent_text()}
        </AlertDialogDescription>
        <ul className="list-disc pl-5 text-sm">
          {props.unsent?.map((project) => (
            <li key={project.id}>{project.name}</li>
          ))}
        </ul>
        <AlertDialogFooter>
          <Button
            variant="outline"
            disabled={props.isBusy}
            onClick={props.onTryAgain}
          >
            {m.account_unsent_try_again()}
          </Button>
          <Button
            variant="secondary"
            disabled={props.isBusy}
            onClick={props.onKeep}
          >
            {m.account_unsent_keep()}
          </Button>
          {/* An alert dialog puts the first focus here: the safe answer. */}
          <AlertDialogCancel>{m.account_unsent_stay()}</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
