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
 * The key of each action: as the tooltip writes it, as `aria-keyshortcuts` names it, and the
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
