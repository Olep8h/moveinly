// "Send link" in a phone's line under the project bar (owner, 2026-12-12, answer 5 of
// docs/plans/2026-12-12-mobile.md): the address of the project, for the same account on a computer
// or a tablet. Pure; `useShareProject` does the asking and the sending.
import type { SyncState } from './cloud/sync'

/**
 * `link`: the account has the project (a server revision), so its address opens it on another
 * device once the same account signs in there. `save-first`: it is only in this browser so far,
 * so the address would open nothing elsewhere: it has to be sent to the account first.
 */
export type ShareChoice = 'link' | 'save-first'

export function shareChoiceOf(
  state: Pick<SyncState, 'ownerId' | 'revision'> | null | undefined,
  ownerId: string,
): ShareChoice {
  return state && state.ownerId === ownerId && state.revision !== null
    ? 'link'
    : 'save-first'
}

/** How the link leaves the phone: the system's share sheet, else the clipboard, else on screen. */
export type ShareMethod = 'share' | 'clipboard' | 'show'

export interface ShareData {
  title: string
  text: string
  url: string
}

interface NavigatorLike {
  share?: (data: ShareData) => Promise<void>
  canShare?: (data: ShareData) => boolean
  clipboard?: { writeText?: (text: string) => Promise<void> }
}

export function shareMethodOf(
  navigator: NavigatorLike | undefined,
  data: ShareData,
): ShareMethod {
  if (typeof navigator?.share === 'function')
    if (typeof navigator.canShare !== 'function' || navigator.canShare(data))
      return 'share'
  if (typeof navigator?.clipboard?.writeText === 'function') return 'clipboard'
  return 'show'
}

/** The project's address on this site (`origin` is the page's own, never a written-in one). */
export function projectLinkOf(origin: string, localizedPath: string): string {
  return new URL(localizedPath, origin).href
}
