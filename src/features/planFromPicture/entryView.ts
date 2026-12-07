// What the entry of "Plan from a picture" shows: whether it is there at all, the plan card by the
// account's access, and a reading that waits for the person. Pure.
import { accessViewOf } from '#/features/aiAccess/accessView'
import type { AiAccess } from '#/features/aiAccess/remote'
import type { DraftList } from './remote'

export type PlanCardView =
  | { kind: 'loading' }
  | { kind: 'error' }
  /** The session has no confirmed account (the server answers 401). */
  | { kind: 'unconfirmed' }
  | { kind: 'none' }
  | { kind: 'waiting' }
  | { kind: 'rejected' }
  | { kind: 'revoked' }
  | { kind: 'no-attempts'; granted: number }
  | { kind: 'ready'; left: number; granted: number }

export function planCardOf(
  access: AiAccess | null | undefined,
  failedWith: number | null,
): PlanCardView {
  if (access === undefined) {
    if (failedWith === 401) return { kind: 'unconfirmed' }
    return failedWith === null ? { kind: 'loading' } : { kind: 'error' }
  }
  const view = accessViewOf(access)
  if (view.kind !== 'approved') return view
  return view.left > 0
    ? { kind: 'ready', left: view.left, granted: view.granted }
    : { kind: 'no-attempts', granted: view.granted }
}

/** The entry is there only when the server says the feature is on. */
export const isFeatureOn = (list: DraftList | undefined): boolean =>
  list?.enabled === true

/**
 * The newest reading this browser can show the person, finished or still running: one whose
 * picture is kept here (the server keeps no picture, so another browser's draft has nothing to be
 * drawn over).
 */
export function waitingDraftOf(
  list: DraftList | undefined,
  kept: ReadonlySet<string>,
): { id: string; state: 'running' | 'done' } | null {
  if (!list?.enabled) return null
  const entry = [...list.drafts]
    .filter(
      (draft) =>
        kept.has(draft.id) &&
        (draft.state === 'running' || draft.state === 'done'),
    )
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .at(0)
  return entry
    ? { id: entry.id, state: entry.state === 'done' ? 'done' : 'running' }
    : null
}
