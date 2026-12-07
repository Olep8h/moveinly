// What the account page says about the access to "Plan from a picture (beta)". Pure.
import { MAX_NOTE_LENGTH } from '#/server/aiAccess/limits'
import type { AiAccess } from './remote'

export type AccessView =
  | { kind: 'none' }
  | { kind: 'waiting' }
  | { kind: 'approved'; left: number; granted: number }
  | { kind: 'rejected' }
  | { kind: 'revoked' }

export function accessViewOf(access: AiAccess | null): AccessView {
  if (access === null) return { kind: 'none' }
  switch (access.state) {
    case 'requested':
      return { kind: 'waiting' }
    case 'approved':
      return {
        kind: 'approved',
        left: Math.max(0, access.granted - access.used),
        granted: access.granted,
      }
    case 'rejected':
      return { kind: 'rejected' }
    case 'revoked':
      return { kind: 'revoked' }
  }
}

/** The note as it will be sent is short enough (the server trims it the same way). */
export const isNoteTooLong = (note: string): boolean =>
  note.trim().length > MAX_NOTE_LENGTH
