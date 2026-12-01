import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createEditorStore } from '../../state/editorStore'
import { runShortcut } from '../../keyboard/shortcuts'
import {
  ACTION_KEYS,
  PANEL_ACTIONS,
  isActionDisabled,
  platformOf,
  shownKey,
} from './panelActions'
import type { EditorState } from '../../state/types'
import type { ActionKind, SelectionAction } from './panelActions'

// No page in unit tests: `runShortcut` only asks whether a target is an element.
beforeAll(() => vi.stubGlobal('HTMLElement', class {}))
afterAll(() => vi.unstubAllGlobals())

const SOFA = {
  kind: 'sofa',
  name: 'Sofa',
  width: 2200,
  depth: 950,
  height: 850,
  color: '#fbc1b8',
}

/** A room with a column, a door, a window, a free wall and a sofa in it; returns the id of each kind. */
function setup() {
  const store = createEditorStore()
  const get = () => store.getState()
  get().setCanvasSize({ width: 800, height: 600 })
  const room = get().addRectRoom({ x: 0, y: 0 }, { x: 6000, y: 4000 }, 'Room')
  get().setTool('door')
  const door = get().placeOpening({ x: 1000, y: 0 }, 0)
  get().setTool('window')
  const window = get().placeOpening({ x: 4000, y: 0 }, 0)
  get().setTool('select')
  const wall = get().addWall({ x: 9000, y: 0 }, { x: 9000, y: 2000 })
  const structure = get().addStructure({ x: 5000, y: 3000 })
  const item = get().addItem(SOFA, { x: 2500, y: 2000 })
  if (!room || !door || !window || !wall) throw new Error('not built')
  return { get, ids: { room, door, window, wall, structure, item } }
}

const LISTS = {
  room: 'rooms',
  wall: 'walls',
  structure: 'structures',
  item: 'items',
  door: 'openings',
  window: 'openings',
  passage: 'openings',
} as const

function count(state: EditorState, kind: ActionKind) {
  return state.plan[LISTS[kind]].length
}

function thing(state: EditorState, kind: ActionKind, id: string) {
  const list: ReadonlyArray<{
    id: string
    locked?: boolean
    rotation?: number
  }> = state.plan[LISTS[kind]]
  return list.find((entry) => entry.id === id)
}

describe('the actions of the selection card', () => {
  it('has Lock and Delete for every kind, Delete last', () => {
    for (const actions of Object.values(PANEL_ACTIONS)) {
      expect(actions).toContain('lock')
      expect(actions.at(-1)).toBe('delete')
    }
  })

  // The rule (2026-12-01): an action in the panel is also on a key. The key its tooltip names does it.
  const kinds = ['item', 'structure', 'door', 'window', 'room', 'wall'] as const
  for (const kind of kinds) {
    for (const action of PANEL_ACTIONS[kind]) {
      it(`${action} on a ${kind}: its key does it`, () => {
        const { get, ids } = setup()
        const id = ids[kind]
        const selection = {
          kind: kind === 'door' || kind === 'window' ? 'opening' : kind,
          id,
        } as const
        get().select(selection)
        const before = get()
        const press = { ...ACTION_KEYS[action].press, target: null }
        expect(runShortcut(press, get())).toBe(true)
        const after = get()
        const expectations: Record<SelectionAction, () => void> = {
          duplicate: () =>
            expect(count(after, kind)).toBe(count(before, kind) + 1),
          rotate: () =>
            expect(thing(after, kind, id)?.rotation).toBe(
              ((thing(before, kind, id)?.rotation ?? 0) + 90) % 360,
            ),
          lock: () => expect(thing(after, kind, id)?.locked).toBe(true),
          delete: () => expect(thing(after, kind, id)).toBeUndefined(),
        }
        expectations[action]()
      })
    }
  }
})

describe('the key as the tooltip writes it', () => {
  it('is Del on Windows and Linux, ⌫ on a Mac; the others are the same everywhere', () => {
    expect(shownKey('delete', 'other')).toBe('Del')
    expect(shownKey('delete', 'mac')).toBe('⌫')
    for (const platform of ['mac', 'other'] as const) {
      expect(shownKey('duplicate', platform)).toBe('Ctrl+D')
      expect(shownKey('rotate', platform)).toBe('Shift+E')
      expect(shownKey('lock', platform)).toBe('L')
    }
  })

  it('tells a Mac, an iPad and the rest apart', () => {
    expect(platformOf({ platform: 'MacIntel' })).toBe('mac')
    expect(platformOf({ platform: 'iPad' })).toBe('mac')
    expect(platformOf({ userAgentData: { platform: 'macOS' } })).toBe('mac')
    expect(platformOf({ platform: 'Win32' })).toBe('other')
    expect(platformOf({ platform: 'Linux x86_64' })).toBe('other')
    expect(
      platformOf({ userAgentData: { platform: 'Windows' }, platform: '' }),
    ).toBe('other')
    expect(platformOf(undefined)).toBe('other')
  })
})

describe('which actions a lock disables', () => {
  const free = { isLocked: false, isInHeldWall: false }
  const locked = { isLocked: true, isInHeldWall: false }
  const inHeldWall = { isLocked: true, isInHeldWall: true }

  it('disables nothing on a free thing', () => {
    for (const action of ['duplicate', 'rotate', 'lock', 'delete'] as const)
      expect(isActionDisabled(action, free)).toBe(false)
  })

  it('locked: Rotate and Delete; a copy is not locked, so Duplicate stays', () => {
    expect(isActionDisabled('rotate', locked)).toBe(true)
    expect(isActionDisabled('delete', locked)).toBe(true)
    expect(isActionDisabled('duplicate', locked)).toBe(false)
    expect(isActionDisabled('lock', locked)).toBe(false)
  })

  it('a door in a held wall: no copy either, it would go into that wall', () => {
    expect(isActionDisabled('duplicate', inHeldWall)).toBe(true)
    expect(isActionDisabled('rotate', inHeldWall)).toBe(true)
    expect(isActionDisabled('delete', inHeldWall)).toBe(true)
    expect(isActionDisabled('lock', inHeldWall)).toBe(false)
  })
})
