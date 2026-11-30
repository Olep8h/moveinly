import { describe, expect, it } from 'vitest'
import { createEditorStore } from './editorStore'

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
  const get = () => store.getState()
  return { store, get }
}

describe('find in catalogue', () => {
  it('opens the finder for a stand-in the catalogue has products of', () => {
    const { get } = setup()
    const itemId = get().addItem(SOFA)
    expect(get().catalogueFinder).toBeNull()
    expect(get().openCatalogueFinder(itemId)).toBe(true)
    expect(get().catalogueFinder).toEqual({ itemId })
    get().closeCatalogueFinder()
    expect(get().catalogueFinder).toBeNull()
  })

  it('says so for a kind the catalogue does not have', () => {
    const { get } = setup()
    const itemId = get().addItem({ ...SOFA, kind: 'generic', name: 'Box' })
    expect(get().openCatalogueFinder(itemId)).toBe(false)
    expect(get().catalogueFinder).toBeNull()
    expect(get().notice).toBe('no-catalogue-kind')
  })

  it('does nothing for an item that is not on the plan', () => {
    const { get } = setup()
    expect(get().openCatalogueFinder('nope')).toBe(false)
    expect(get().catalogueFinder).toBeNull()
  })

  it('closes the finder when its item is deleted, also by undo', () => {
    const { get } = setup()
    const itemId = get().addItem(SOFA)
    get().openCatalogueFinder(itemId)
    get().deleteItem(itemId)
    expect(get().catalogueFinder).toBeNull()

    // An item that goes away by undo takes its finder with it too.
    const other = get().addItem(SOFA)
    get().openCatalogueFinder(other)
    get().undo()
    expect(get().plan.items.some((item) => item.id === other)).toBe(false)
    expect(get().catalogueFinder).toBeNull()
  })

  it('keeps the finder open while its item changes', () => {
    const { get } = setup()
    const itemId = get().addItem(SOFA)
    const other = get().addItem(SOFA)
    get().openCatalogueFinder(itemId)
    get().moveItem(itemId, { x: 100, y: 0 })
    get().deleteItem(other)
    expect(get().catalogueFinder).toEqual({ itemId })
  })
})
