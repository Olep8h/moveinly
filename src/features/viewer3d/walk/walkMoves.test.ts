import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom, walkWorld } from '#/domain'
import { eyeView, poseOf } from './walkCamera'
import {
  pitchOf,
  shiftView,
  stepView,
  tiltView,
  turnView,
  wheelLook,
} from './walkMoves'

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

describe('wheelLook', () => {
  it('a sideways swipe turns, an up or down one tilts, a quarter of a degree a pixel', () => {
    const look = wheelLook({ deltaX: 100, deltaY: 0, deltaMode: 0 })
    expect(look.turn).toBeCloseTo((25 * Math.PI) / 180, 9)
    expect(look.tilt).toBeCloseTo(0, 9)
    // Scrolling down looks down.
    expect(wheelLook({ deltaX: 0, deltaY: 40, deltaMode: 0 }).tilt).toBeCloseTo(
      (-10 * Math.PI) / 180,
      9,
    )
  })

  it('a wheel that counts lines counts 16 pixels a line', () => {
    expect(wheelLook({ deltaX: 0, deltaY: 3, deltaMode: 1 }).tilt).toBeCloseTo(
      (-12 * Math.PI) / 180,
      9,
    )
  })

  it('turnView turns about the eye, keeping where it stands and the tilt', () => {
    const view = tiltView(
      eyeView({ position: { x: 1000, y: 1000 }, heading: { x: 1, y: 0 } }),
      0.2,
    )
    const turned = turnView(view, Math.PI / 2)
    expect(turned.position.distanceTo(view.position)).toBeLessThan(1e-9)
    expect(poseOf(turned).heading.y).toBeCloseTo(1, 9)
    expect(pitchOf(turned)).toBeCloseTo(0.2, 9)
  })
})
