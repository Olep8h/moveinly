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

/** The question before an account is closed: it cannot be taken back. */
export function DeleteAccountDialog(props: {
  email: string
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={props.isOpen} onOpenChange={props.onOpenChange}>
      <AlertDialogContent>
        <AlertDialogTitle>{m.account_delete_title()}</AlertDialogTitle>
        <AlertDialogDescription>
          {m.account_delete_text({ email: props.email })}
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.editor_cancel()}</AlertDialogCancel>
          <AlertDialogAction onClick={props.onConfirm}>
            {m.account_delete_confirm()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
