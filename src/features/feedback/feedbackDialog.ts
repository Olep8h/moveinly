// Whether the feedback dialog is open, for the whole page: the header's button and the
// catalogue's "Nothing found? Tell us" open it, and the one dialog (`FeedbackHost`, in the root
// route) shows it. A plain store, so callers anywhere need no provider.
import { useSyncExternalStore } from 'react'
import type { Topic } from '#/server/feedback/schema'

export interface FeedbackDialogState {
  isOpen: boolean
  /** The topic picked by what opened it; null: the person picks it. */
  topic: Topic | null
  /** Counts the openings: each one starts a fresh form. */
  opening: number
}

let state: FeedbackDialogState = { isOpen: false, topic: null, opening: 0 }
/** Where the focus goes back when the dialog closes. */
let opener: HTMLElement | null = null
const listeners = new Set<() => void>()

const emit = () => {
  for (const listener of listeners) listener()
}

/**
 * Opens the dialog. `from` is the element the focus goes back to; by default the one that has
 * the focus now (the button or link that was used).
 */
export function openFeedback(
  options: { topic?: Topic; from?: HTMLElement | null } = {},
): void {
  opener =
    options.from ??
    (typeof document !== 'undefined' &&
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null)
  state = {
    isOpen: true,
    topic: options.topic ?? null,
    opening: state.opening + 1,
  }
  emit()
}

export function closeFeedback(): void {
  if (!state.isOpen) return
  state = { ...state, isOpen: false }
  emit()
}

/** The element that opened the dialog, once: the dialog's close gives it the focus back. */
export function takeOpener(): HTMLElement | null {
  const element = opener
  opener = null
  return element
}

export const feedbackDialogState = () => state

export function subscribeFeedbackDialog(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const CLOSED: FeedbackDialogState = { isOpen: false, topic: null, opening: 0 }

/** The dialog's state; always closed on the server and in the first render after it. */
export function useFeedbackDialog(): FeedbackDialogState {
  return useSyncExternalStore(
    subscribeFeedbackDialog,
    feedbackDialogState,
    () => CLOSED,
  )
}
