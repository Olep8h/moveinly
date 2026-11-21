import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { m } from '#/paraglide/messages'
import type { StoredProject } from '../repository'

/** The question before a project is deleted. */
export function DeleteProjectDialog(props: {
  project: StoredProject | null
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog
      open={props.project !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) props.onCancel()
      }}
    >
      <AlertDialogContent>
        <AlertDialogTitle>
          {m.projects_delete_title({ name: props.project?.name ?? '' })}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {m.projects_delete_text()}
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.editor_cancel()}</AlertDialogCancel>
          <AlertDialogAction onClick={props.onConfirm}>
            {m.projects_delete()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
