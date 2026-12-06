import { describe, expect, it } from 'vitest'
import { EYE_HEIGHT } from '#/domain'
import { MM } from '../geometry'
import {
  LOOK_AHEAD,
  eyeView,
  glideMs,
  poseOf,
  minPressSeconds,
  turnHeading,
  turnOf,
  walkDelta,
  walkKeyOf,
} from './walkCamera'

const pose = { position: { x: 2000, y: 1500 }, heading: { x: 0, y: -1 } }

describe('eyeView', () => {
  it('puts the eye at eye height and the target just ahead', () => {
    const view = eyeView(pose)
    expect(view.position.toArray()).toEqual([2, EYE_HEIGHT * MM, 1.5])
    expect(view.target.x).toBeCloseTo(2)
    expect(view.target.y).toBeCloseTo(EYE_HEIGHT * MM)
    expect(view.target.z).toBeCloseTo(1.5 - LOOK_AHEAD)
  })

  it('poseOf gives the pose back', () => {
    const back = poseOf(eyeView(pose))
    expect(back.position.x).toBeCloseTo(2000, 6)
    expect(back.position.y).toBeCloseTo(1500, 6)
    expect(back.heading.x).toBeCloseTo(0, 6)
    expect(back.heading.y).toBeCloseTo(-1, 6)
  })
})

describe('glideMs', () => {
  it('lasts by distance, from 300 ms to 1.2 s', () => {
    expect(glideMs({ x: 0, y: 0 }, { x: 10, y: 0 })).toBe(300)
    expect(glideMs({ x: 0, y: 0 }, { x: 10_000, y: 0 })).toBe(1200)
    expect(glideMs({ x: 0, y: 0 }, { x: 1800, y: 0 })).toBe(750)
  })
})

describe('walkKeyOf', () => {
  it('reads the walking keys in either case', () => {
    expect(walkKeyOf('w')).toBe('forward')
    expect(walkKeyOf('W')).toBe('forward')
    expect(walkKeyOf('ArrowUp')).toBe('forward')
    expect(walkKeyOf('s')).toBe('back')
    expect(walkKeyOf('ArrowDown')).toBe('back')
    expect(walkKeyOf('a')).toBe('left')
    expect(walkKeyOf('d')).toBe('right')
    expect(walkKeyOf('ArrowLeft')).toBe('turnLeft')
    expect(walkKeyOf('ArrowRight')).toBe('turnRight')
    expect(walkKeyOf('PageUp')).toBe('lookUp')
    expect(walkKeyOf('PageDown')).toBe('lookDown')
    expect(walkKeyOf('q')).toBeNull()
  })
})

describe('walkDelta', () => {
  it('walks along the heading at 1.2 m/s', () => {
    const delta = walkDelta(new Set(['forward']), pose.heading, 0.5)
    expect(delta.x).toBeCloseTo(0)
    expect(delta.y).toBeCloseTo(-600)
  })

  it('steps right of the heading, and keeps the speed going diagonally', () => {
    const right = walkDelta(new Set(['right']), pose.heading, 0.5)
    expect(right.x).toBeCloseTo(600)
    const both = walkDelta(new Set(['forward', 'right']), pose.heading, 0.5)
    expect(Math.hypot(both.x, both.y)).toBeCloseTo(600)
  })

  it('is nothing when forward and back cancel', () => {
    expect(walkDelta(new Set(['forward', 'back']), pose.heading, 0.5)).toEqual({
      x: 0,
      y: 0,
    })
  })
})

describe('turning', () => {
  it('turns at 90° a second, right for the right arrow', () => {
    expect(turnOf(new Set(['turnRight']), 1)).toBeCloseTo(Math.PI / 2)
    expect(turnOf(new Set(['turnLeft']), 0.5)).toBeCloseTo(-Math.PI / 4)
    const right = turnHeading(pose.heading, Math.PI / 2)
    expect(right.x).toBeCloseTo(1)
    expect(right.y).toBeCloseTo(0)
  })
})

describe('minPressSeconds', () => {
  it('a press acts long enough for 25 cm or 10°', () => {
    expect(minPressSeconds('forward')).toBeCloseTo(250 / 1200, 9)
    expect(minPressSeconds('left')).toBeCloseTo(250 / 1200, 9)
    expect(minPressSeconds('turnLeft')).toBeCloseTo(10 / 90, 9)
    expect(minPressSeconds('lookUp')).toBe(0)
  })
})
