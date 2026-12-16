// Drawing with two clicks, beside drawing with a drag, and an exact length typed between them.
import { describe, expect, it } from 'vitest'
import { mmToPx, vec } from '#/domain'
import { createEditorStore } from '../state/editorStore'
import { finishAtLength, openDraft } from '../draw/openDraft'
import { runCanvasKey } from './canvasKeys'
import { finishGesture } from './gestureEnd'
import { continueGesture } from './gestureMove'
import { hoverAt, startGesture } from './gestureStart'
import type { Point } from '#/domain'
import type { Tool } from '../state/editorStore'

function setup(tool: Tool) {
  const store = createEditorStore()
  store.getState().setCanvasSize({ width: 1000, height: 800 })
  store.getState().setTool(tool)
  const px = (point: Point) => mmToPx(point, store.getState().viewport)
  const release = (at: Point) => ({
    canvasPoint: at,
    altKey: false,
    timeStamp: 0,
  })
  const click = (point: Point) => {
    const at = px(point)
    const { gesture } = startGesture(store.getState(), {
      canvasPoint: at,
      isPan: false,
      altKey: false,
    })
    finishGesture(store.getState(), gesture, release(at), null)
  }
  const hover = (point: Point) => hoverAt(store.getState(), px(point), false)
  const drag = (from: Point, to: Point) => {
    const { gesture } = startGesture(store.getState(), {
      canvasPoint: px(from),
      isPan: false,
      altKey: false,
    })
    const going = continueGesture(store.getState(), gesture, {
      previous: px(from),
      current: px(to),
      altKey: false,
    })
    finishGesture(store.getState(), going, release(px(to)), null)
  }
  return { store, click, hover, drag }
}

describe('a wall and a room with two clicks', () => {
  it('the first click opens the shape, which follows the pointer; the second ends it', () => {
    const { store, click, hover } = setup('wall')
    click({ x: 0, y: 0 })
    expect(store.getState().plan.walls).toHaveLength(0)
    hover({ x: 2000, y: 0 })
    expect(openDraft(store.getState())?.end).toEqual({ x: 2000, y: 0 })
    click({ x: 3000, y: 0 })
    expect(store.getState().plan.walls).toHaveLength(1)
    expect(openDraft(store.getState())).toBeNull()
  })
  it('works for a rectangle, and a drag still does', () => {
    const { store, click, drag } = setup('rect')
    click({ x: 0, y: 0 })
    click({ x: 4000, y: 3000 })
    expect(store.getState().plan.rooms).toHaveLength(1)
    store.getState().setTool('rect')
    drag({ x: 6000, y: 0 }, { x: 9000, y: 3000 })
    expect(store.getState().plan.rooms).toHaveLength(2)
  })
  it('Enter on the plan ends it where the pointer has it', () => {
    const { store, click, hover } = setup('wall')
    click({ x: 0, y: 0 })
    hover({ x: 0, y: 2000 })
    runCanvasKey({ key: 'Enter', shiftKey: false }, store.getState())
    const [wall] = store.getState().plan.walls
    expect(vec.distance(wall.a, wall.b)).toBe(2000)
  })
})

describe('an exact length', () => {
  it('ends the wall that long, towards the pointer', () => {
    const { store, click, hover } = setup('wall')
    click({ x: 0, y: 0 })
    hover({ x: 0, y: 2000 })
    expect(finishAtLength(store.getState(), 'abc')).toBe(false)
    expect(finishAtLength(store.getState(), '317,5')).toBe(true)
    expect(store.getState().plan.walls[0].b).toEqual({ x: 0, y: 3175 })
  })
  it('gives a room both sides, and refuses one too small or too large', () => {
    const { store, click, hover } = setup('rect')
    click({ x: 0, y: 0 })
    hover({ x: -2000, y: 2000 })
    expect(finishAtLength(store.getState(), '1 × 1')).toBe(false)
    expect(finishAtLength(store.getState(), '99999999 × 300')).toBe(false)
    expect(finishAtLength(store.getState(), '412 × 305')).toBe(true)
    const xs = store.getState().plan.rooms[0].points.map((point) => point.x)
    expect(Math.min(...xs)).toBe(-4120)
  })
  it('places the next corner of a room drawn by points, which stays open', () => {
    const { store, click, hover } = setup('polygon')
    click({ x: 0, y: 0 })
    hover({ x: 1000, y: 0 })
    expect(finishAtLength(store.getState(), '437')).toBe(true)
    expect(store.getState().draftPolygon?.points.at(-1)).toEqual({
      x: 4370,
      y: 0,
    })
  })
  it('has nothing to do when nothing is drawn', () => {
    expect(finishAtLength(setup('wall').store.getState(), '300')).toBe(false)
  })
})
