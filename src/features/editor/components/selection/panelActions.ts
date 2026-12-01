// The actions in the title line of the selection's card: which a kind of selection has, and the
// key that does the same thing (shown in the button's tooltip, tested against the shortcuts).
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'

export type SelectionAction = 'duplicate' | 'rotate' | 'lock' | 'delete'

/** What can be selected, with doors, windows and passages told apart (as `deletableKind`). */
export type ActionKind =
  'room' | 'wall' | 'structure' | 'item' | 'door' | 'window' | 'passage'

const OPENING: ReadonlyArray<SelectionAction> = ['duplicate', 'lock', 'delete']
const FURNITURE: ReadonlyArray<SelectionAction> = [
  'duplicate',
  'rotate',
  'lock',
  'delete',
]

/** The actions of each kind, in the order they stand; Delete is always last. */
export const PANEL_ACTIONS: Readonly<
  Record<ActionKind, ReadonlyArray<SelectionAction>>
> = {
  item: FURNITURE,
  structure: FURNITURE,
  door: OPENING,
  window: OPENING,
  passage: OPENING,
  room: ['lock', 'delete'],
  wall: ['lock', 'delete'],
}

type KeyPress = Pick<
  ReactKeyboardEvent,
  'key' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'
>

/**
 * The key of each action: as the tooltip writes it (`shownKey` names it for a Mac), as `aria-keyshortcuts` names it, and the
 * press itself (Ctrl stands for Cmd too on a Mac).
 */
export const ACTION_KEYS: Readonly<
  Record<SelectionAction, { shown: string; aria: string; press: KeyPress }>
> = {
  duplicate: {
    shown: 'Ctrl+D',
    aria: 'Control+D Meta+D',
    press: key('d', { ctrlKey: true }),
  },
  rotate: {
    shown: 'Shift+E',
    aria: 'Shift+E',
    press: key('E', { shiftKey: true }),
  },
  lock: { shown: 'L', aria: 'L', press: key('l') },
  delete: { shown: 'Del', aria: 'Delete Backspace', press: key('Delete') },
}

/**
 * True when the action would do nothing for a lock (the button stays focusable, the hint says
 * why). Locked: no turn, no delete; a copy is not locked, so it can be made. A door or window
 * in a held wall cannot be copied either: the copy would go into that wall.
 */
export function isActionDisabled(
  action: SelectionAction,
  lock: { isLocked: boolean; isInHeldWall: boolean },
): boolean {
  if (action === 'rotate' || action === 'delete') return lock.isLocked
  if (action === 'duplicate') return lock.isInHeldWall
  return false
}

/** Where the page runs, as far as the names of keys go. */
export type KeyPlatform = 'mac' | 'other'

/** The keys a Mac's keyboard names otherwise: its Delete is the key Windows calls Backspace. */
const ON_MAC: Partial<Record<SelectionAction, string>> = { delete: '⌫' }

/** The key of an action as its tooltip writes it on this platform. */
export function shownKey(
  action: SelectionAction,
  platform: KeyPlatform,
): string {
  return (
    (platform === 'mac' ? ON_MAC[action] : undefined) ??
    ACTION_KEYS[action].shown
  )
}

interface NavigatorLike {
  platform?: string
  userAgentData?: { platform: string }
}

/** A Mac (or an iPad, whose keyboard has the same keys) by what the browser says it runs on. */
export function platformOf(navigator: NavigatorLike | undefined): KeyPlatform {
  const name = navigator?.userAgentData?.platform || navigator?.platform || ''
  return /mac|iphone|ipad|ipod/i.test(name) ? 'mac' : 'other'
}

/** The platform of this page; 'other' on the server (the editor renders in the browser only). */
export function currentPlatform(): KeyPlatform {
  return platformOf(typeof navigator === 'undefined' ? undefined : navigator)
}

function key(name: string, modifiers: Partial<KeyPress> = {}): KeyPress {
  return {
    key: name,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...modifiers,
  }
}
