import { describe, expect, it } from 'vitest'
import { createEditorStore } from '../state/editorStore'
import { runCanvasKey } from './canvasKeys'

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
  const get = () => store.getState()
  get().setCanvasSize({ width: 800, height: 600 })
  const press = (key: string, shiftKey = false) =>
    runCanvasKey({ key, shiftKey }, get())
  return { get, press }
}

describe('keys of the plan', () => {
  it('moves the selected item with the arrows, ten steps with Shift', () => {
    const { get, press } = setup()
    const id = get().addItem(SOFA, { x: 0, y: 0 })
    const item = () => get().plan.items.find((entry) => entry.id === id)
    expect(press('ArrowRight')).toEqual({ kind: 'handled' })
    const step = item()?.x ?? 0
    expect(step).toBeGreaterThan(0)
    press('ArrowDown', true)
    expect(item()).toMatchObject({ x: step, y: step * 10 })
  })

  it('pans with the arrows when nothing is selected', () => {
    const { get, press } = setup()
    const before = get().viewport
    press('ArrowLeft')
    expect(get().viewport.offsetX - before.offsetX).toBe(40)
    press('ArrowUp', true)
    expect(get().viewport.offsetY - before.offsetY).toBe(200)
    expect(get().plan.items).toEqual([])
  })

  it('zooms and resets the view', () => {
    const { get, press } = setup()
    const { scale } = get().viewport
    press('+')
    expect(get().viewport.scale).toBeCloseTo(scale * 1.25)
    press('-')
    expect(get().viewport.scale).toBeCloseTo(scale)
    press('=')
    press('0')
    expect(get().viewport.scale).toBeCloseTo(scale)
  })

  it('adds what the tool draws with Enter, in the middle of the view', () => {
    const { get, press } = setup()
    expect(press('Enter')).toEqual({ kind: 'ignored' })
    get().setTool('rect')
    expect(press('Enter')).toEqual({ kind: 'handled' })
    expect(get().plan.rooms).toHaveLength(1)
    get().setTool('wall')
    press('Enter')
    get().setTool('column')
    press('Enter')
    expect(get().plan.structures).toHaveLength(1)
  })

  it('asks for the menu of the selection at the selected thing', () => {
    const { get, press } = setup()
    expect(press('ContextMenu')).toEqual({ kind: 'ignored' })
    get().addItem(SOFA, { x: 0, y: 0 })
    // The item stands at the plan origin, which is the middle of the canvas.
    expect(press('ContextMenu')).toEqual({
      kind: 'menu',
      at: { x: 400, y: 300 },
    })
    expect(press('F10')).toEqual({ kind: 'ignored' })
    expect(press('F10', true)).toMatchObject({ kind: 'menu' })
  })

  it('leaves other keys alone', () => {
    const { press } = setup()
    expect(press('a')).toEqual({ kind: 'ignored' })
    expect(press('Tab')).toEqual({ kind: 'ignored' })
  })
})
