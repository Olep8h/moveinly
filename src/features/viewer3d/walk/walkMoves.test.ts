import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom, walkWorld } from '#/domain'
import { eyeView, poseOf } from './walkCamera'
import { pitchOf, shiftView, stepView, tiltView } from './walkMoves'

const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const world = walkWorld({ ...createEmptyPlan(), rooms: [room] })
const start = eyeView({
  position: { x: 2000, y: 1500 },
  heading: { x: 0, y: -1 },
})

describe('stepView', () => {
  it('walks with the held keys and keeps the eye level', () => {
    const view = stepView(start, world, new Set(['forward']), 0.5)
    const pose = poseOf(view)
    expect(pose.position.x).toBeCloseTo(2000)
    expect(pose.position.y).toBeCloseTo(900)
    expect(view.position.y).toBeCloseTo(start.position.y)
  })

  it('stops at a wall and slides along it', () => {
    const view = stepView(start, world, new Set(['forward']), 5)
    expect(poseOf(view).position.y).toBeGreaterThanOrEqual(249)
  })

  it('turns right with the right arrow', () => {
    const pose = poseOf(stepView(start, world, new Set(['turnRight']), 1))
    expect(pose.heading.x).toBeCloseTo(1)
    expect(pose.position).toEqual({ x: 2000, y: 1500 })
  })
})

describe('tiltView', () => {
  it('tilts the head, at most 60° up or down', () => {
    expect(pitchOf(tiltView(start, Math.PI / 12))).toBeCloseTo(Math.PI / 12)
    expect(pitchOf(tiltView(start, 2))).toBeCloseTo(Math.PI / 3)
    expect(pitchOf(tiltView(start, -2))).toBeCloseTo(-Math.PI / 3)
  })

  it('keeps the tilt while walking', () => {
    const tilted = tiltView(start, Math.PI / 12)
    const walked = stepView(tilted, world, new Set(['forward']), 0.5)
    expect(pitchOf(walked)).toBeCloseTo(Math.PI / 12)
    expect(poseOf(walked).position.y).toBeCloseTo(900)
  })
})

describe('shiftView', () => {
  it('moves the eye and what it looks at together', () => {
    const view = shiftView(start, { x: 500, y: 0 })
    expect(poseOf(view).position).toEqual({ x: 2500, y: 1500 })
    expect(pitchOf(view)).toBeCloseTo(0)
  })
})
