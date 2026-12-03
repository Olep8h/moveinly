import { Suspense, lazy, useId } from 'react'
import { Dialog, DialogContent, DialogTitle } from '#/components/ui/dialog'
import { m } from '#/paraglide/messages'
import { closeFeedback, takeOpener, useFeedbackDialog } from '../feedbackDialog'
import { FeedbackFormSkeleton } from './FeedbackFormSkeleton'

// The form's code comes only when someone opens it: the header's button is on every page.
const FeedbackForm = lazy(() =>
  import('./FeedbackForm').then((module) => ({ default: module.FeedbackForm })),
)

/** Where the focus goes when what opened the dialog is gone (a list that changed meanwhile). */
const FALLBACK_SELECTOR = '[data-feedback-button]'

/**
 * The feedback form in place, over any page: opened by the header's button or the catalogue's
 * "Nothing found? Tell us" (`openFeedback`). One for the whole app, in the root route. Escape
 * closes it, and the focus goes back to what opened it.
 */
export function FeedbackDialog() {
  const dialog = useFeedbackDialog()
  const descriptionId = useId()
  return (
    <Dialog
      open={dialog.isOpen}
      onOpenChange={(isOpen) => {
        if (!isOpen) closeFeedback()
      }}
    >
      <DialogContent
        closeLabel={m.feedback_close()}
        aria-describedby={descriptionId}
        className="gap-5 sm:max-w-3xl"
        // The dialog itself takes the focus: its name and its sentence are read first, and
        // the form, which may still be on its way, is the next stop.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          ;(event.currentTarget as HTMLElement | null)?.focus()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          const opener = takeOpener()
          const target = opener?.isConnected
            ? opener
            : Array.from(
                document.querySelectorAll<HTMLElement>(FALLBACK_SELECTOR),
              ).find((button) => button.offsetParent !== null)
          target?.focus()
        }}
      >
        <div className="flex flex-col gap-1.5 pr-6">
          <DialogTitle className="text-2xl">{m.feedback_title()}</DialogTitle>
          <p
            id={descriptionId}
            className="text-muted-foreground text-sm text-pretty"
          >
            {m.feedback_intro()}
          </p>
        </div>
        <Suspense fallback={<FeedbackFormSkeleton />}>
          <FeedbackForm
            key={dialog.opening}
            initialTopic={dialog.topic}
            onBack={closeFeedback}
            place="dialog"
          />
        </Suspense>
      </DialogContent>
    </Dialog>
  )
}
