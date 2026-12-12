import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createEditorStore } from '../state/editorStore'
import { runShortcut } from './shortcuts'

// No page in unit tests: an element is anything made from this class.
class FakeElement {
  tagName: string
  isContentEditable = false
  private insideOf: string | null
  constructor(tagName = 'DIV', insideOf: string | null = null) {
    this.tagName = tagName
    this.insideOf = insideOf
  }
  closest(selector: string) {
    return this.insideOf !== null && selector.includes(this.insideOf)
      ? this
      : null
  }
}
beforeAll(() => vi.stubGlobal('HTMLElement', FakeElement))
afterAll(() => vi.unstubAllGlobals())

const SOFA = {
  kind: 'sofa',
  name: 'Sofa',
  width: 2200,
  depth: 950,
  height: 850,
  color: '#fbc1b8',
}

function setup() {
  const store = createEditorStore()
  store.getState().setCanvasSize({ width: 800, height: 600 })
  const press = (
    key: string,
    options: {
      shift?: boolean
      ctrl?: boolean
      alt?: boolean
      on?: FakeElement
    } = {},
  ) =>
    runShortcut(
      {
        key,
        shiftKey: options.shift ?? false,
        ctrlKey: options.ctrl ?? false,
        metaKey: false,
        altKey: options.alt ?? false,
        target: (options.on ?? null) as unknown as EventTarget | null,
      },
      store.getState(),
    )
  return { store, press, get: () => store.getState() }
}

describe('editor shortcuts', () => {
  it('picks a tool by its letter, in either case', () => {
    const { press, get } = setup()
    for (const [key, tool] of [
      ['r', 'rect'],
      ['P', 'polygon'],
      ['w', 'wall'],
      ['c', 'column'],
      ['D', 'door'],
      ['o', 'window'],
      ['v', 'select'],
    ] as const) {
      expect(press(key)).toBe(true)
      expect(get().tool).toBe(tool)
    }
  })

  it('starts no drawing in the phone layout', () => {
    const { store, get } = setup()
    for (const key of ['r', 'p', 'w', 'c', 'd', 'o']) {
      const press = {
        key,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        target: null,
      }
      expect(runShortcut(press, store.getState(), { isPhone: true })).toBe(
        false,
      )
    }
    expect(get().tool).toBe('select')
  })

  it('leaves alone a key that is not a shortcut, and keys with Alt', () => {
    const { press, get } = setup()
    expect(press('x')).toBe(false)
    expect(press('Enter')).toBe(false)
    expect(press('r', { alt: true })).toBe(false)
    expect(get().tool).toBe('select')
  })

  it('stays out of text fields, menus and dialogs', () => {
    const { press, get } = setup()
    expect(press('r', { on: new FakeElement('INPUT') })).toBe(false)
    expect(press('r', { on: new FakeElement('DIV', 'dialog') })).toBe(false)
    expect(press('z', { ctrl: true, on: new FakeElement('TEXTAREA') })).toBe(
      false,
    )
    expect(get().tool).toBe('select')
    // Ctrl+D in the context menu does nothing, but the browser's bookmark dialog must not open.
    expect(press('d', { ctrl: true, on: new FakeElement('DIV', 'menu') })).toBe(
      true,
    )
  })

  it('turns, copies and deletes the selected item', () => {
    const { press, get } = setup()
    const id = get().addItem(SOFA)
    const item = () => get().plan.items.find((entry) => entry.id === id)
    expect(press('e')).toBe(true)
    expect(item()?.rotation).toBe(15)
    expect(press('Q', { shift: true })).toBe(true)
    expect(item()?.rotation).toBe(285)
    expect(press('d', { ctrl: true })).toBe(true)
    expect(get().plan.items).toHaveLength(2)
    expect(press('Delete')).toBe(true)
    expect(get().plan.items).toHaveLength(1)
    // Nothing selected: Delete is not ours, Q and E turn nothing.
    get().select(null)
    expect(press('Delete')).toBe(false)
    expect(press('e')).toBe(false)
  })

  it('undoes and redoes', () => {
    const { press, get } = setup()
    get().addItem(SOFA)
    expect(press('z', { ctrl: true })).toBe(true)
    expect(get().plan.items).toHaveLength(0)
    expect(press('Z', { ctrl: true, shift: true })).toBe(true)
    expect(get().plan.items).toHaveLength(1)
    press('z', { ctrl: true })
    expect(press('y', { ctrl: true })).toBe(true)
    expect(get().plan.items).toHaveLength(1)
  })

  it('opens the product of the selected item, and the shopping list', () => {
    const { press, get } = setup()
    expect(press('b')).toBe(false)
    const id = get().addItem(SOFA)
    expect(press('b')).toBe(true)
    expect(get().productEditor).toEqual({ itemId: id })
    get().closeProductEditor()
    const productId = get().addProduct({ name: 'KIVIK' }, id)
    press('B')
    expect(get().productEditor).toEqual({ productId })
    expect(press('B', { shift: true })).toBe(true)
    expect(get().isShoppingListOpen).toBe(true)
  })

  it('finds the selected item in the catalogue with K', () => {
    const { press, get } = setup()
    expect(press('k')).toBe(false)
    const id = get().addItem(SOFA)
    expect(press('k')).toBe(true)
    expect(get().catalogueFinder).toEqual({ itemId: id })
    get().closeCatalogueFinder()
    // A kind the catalogue does not have: the hint says so.
    get().addItem({ ...SOFA, kind: 'generic', name: 'Box' })
    expect(press('K')).toBe(true)
    expect(get().catalogueFinder).toBeNull()
    expect(get().notice).toBe('no-catalogue-kind')
  })

  it('furnishes the selected room within a budget with K', () => {
    const { press, get } = setup()
    const roomId = get().addRectRoom(
      { x: 0, y: 0 },
      { x: 4000, y: 3000 },
      'Room 1',
    )
    if (roomId === null) throw new Error('no room')
    get().selectRoom(roomId)
    expect(press('k')).toBe(true)
    expect(get().roomBudget).toEqual({ roomId })
    expect(get().catalogueFinder).toBeNull()
    // With an item selected, K is still "Find in catalogue".
    const id = get().addItem(SOFA)
    expect(press('k')).toBe(true)
    expect(get().catalogueFinder).toEqual({ itemId: id })
    expect(get().roomBudget).toBeNull()
  })

  it('steps back with Escape: the tool first, then the selection', () => {
    const { press, get } = setup()
    get().addItem(SOFA)
    press('r')
    expect(press('Escape')).toBe(true)
    expect(get().tool).toBe('select')
    get().select({ kind: 'item', id: get().plan.items[0].id })
    press('Escape')
    expect(get().selection).toBeNull()
  })

  it('holds the pan key with Space, except on a button', () => {
    const { press, get } = setup()
    expect(press(' ', { on: new FakeElement('BUTTON') })).toBe(false)
    expect(get().isPanKeyHeld).toBe(false)
    expect(press(' ')).toBe(true)
    expect(get().isPanKeyHeld).toBe(true)
  })

  it('locks and unlocks the selection with L', () => {
    const { press, get } = setup()
    expect(press('l')).toBe(false)
    const id = get().addItem(SOFA)
    expect(press('L')).toBe(true)
    expect(get().plan.items[0].locked).toBe(true)
    // Locked: Delete is still ours (the browser must not act on it), but nothing goes.
    expect(press('Delete')).toBe(true)
    expect(get().plan.items).toHaveLength(1)
    expect(get().notice).toBe('locked')
    press('l')
    expect(get().plan.items[0]).not.toHaveProperty('locked')
    expect(get().selection).toEqual({ kind: 'item', id })
  })

  it('locks and unlocks the rooms, walls, doors and windows with Shift+L', () => {
    const { press, get } = setup()
    // Nothing built yet: nothing to lock, and the key is left alone.
    expect(press('L', { shift: true })).toBe(false)
    get().addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room 1')
    const sofa = get().addItem(SOFA, { x: 2000, y: 1500 })
    // With an item selected too: Shift+L is about the building, not about the selection.
    expect(press('L', { shift: true })).toBe(true)
    expect(get().plan.rooms[0].locked).toBe(true)
    expect(get().plan.items[0]).not.toHaveProperty('locked')
    expect(get().selection).toEqual({ kind: 'item', id: sofa })
    expect(press('l', { shift: true })).toBe(true)
    expect(get().plan.rooms[0]).not.toHaveProperty('locked')
  })

  it('centres the selected item between the walls with X and Y', () => {
    const { press, get } = setup()
    expect(press('x')).toBe(false)
    get().addRectRoom({ x: 0, y: 0 }, { x: 4000, y: 3000 }, 'Room 1')
    get().addItem(SOFA, { x: 1500, y: 1000 })
    expect(press('x')).toBe(true)
    expect(get().plan.items[0]).toMatchObject({ x: 2000, y: 1000 })
    expect(press('Y')).toBe(true)
    expect(get().plan.items[0]).toMatchObject({ x: 2000, y: 1500 })
    // With Ctrl or Cmd these keys belong to the browser and to redo.
    get().select({ kind: 'room', id: get().plan.rooms[0].id })
    expect(press('x')).toBe(false)
  })
})
