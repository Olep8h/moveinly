import { useState } from 'react'
import { useFeedbackDialog } from './feedbackDialog'

/**
 * The open state of the header icon's tooltip. It is never open while the feedback dialog is:
 * an open tooltip is a layer over the dialog and would take its Escape. That happens when the
 * dialog's close gives the icon the focus (the tooltip opens) and the icon is then hidden without
 * losing it (the editor's bar under 1280 px), and the dialog is opened from somewhere else.
 * A tooltip opened before an opening of the dialog stays closed after it. (`FeedbackButton` also
 * closes it without the fade, for the same reason.)
 */
export function useFeedbackTooltip() {
  const dialog = useFeedbackDialog()
  // The opening during which the tooltip was opened; null: closed.
  const [openedDuring, setOpenedDuring] = useState<number | null>(null)
  return {
    open: !dialog.isOpen && openedDuring === dialog.opening,
    onOpenChange: (open: boolean) =>
      setOpenedDuring(open ? dialog.opening : null),
  }
}
