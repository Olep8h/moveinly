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
import type { ResolvingConflict } from '../useProjectsScreen'

/**
 * The question when a project differs here and in the account: take the account's version, or
 * keep this browser's as a copy. For a project deleted elsewhere: delete it here too, or keep it.
 */
export function ResolveConflictDialog(props: {
  resolving: ResolvingConflict | null
  onCancel: () => void
  onResolve: (choice: 'take-theirs' | 'keep-mine-as-copy') => void
}) {
  const { resolving } = props
  const isDeleted = resolving?.kind === 'deleted'
  return (
    <AlertDialog
      open={resolving !== null}
      onOpenChange={(isOpen) => !isOpen && props.onCancel()}
    >
      <AlertDialogContent>
        <AlertDialogTitle>
          {isDeleted
            ? m.sync_resolve_deleted_title({ name: resolving.project.name })
            : m.sync_resolve_title({ name: resolving?.project.name ?? '' })}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {isDeleted ? m.sync_resolve_deleted_text() : m.sync_resolve_text()}
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.editor_cancel()}</AlertDialogCancel>
          {(['take-theirs', 'keep-mine-as-copy'] as const).map((choice) => (
            <AlertDialogAction
              key={choice}
              onClick={() => props.onResolve(choice)}
            >
              {isDeleted
                ? choice === 'take-theirs'
                  ? m.sync_resolve_deleted_delete()
                  : m.sync_resolve_deleted_keep()
                : choice === 'take-theirs'
                  ? m.sync_resolve_theirs()
                  : m.sync_resolve_copy()}
            </AlertDialogAction>
          ))}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
