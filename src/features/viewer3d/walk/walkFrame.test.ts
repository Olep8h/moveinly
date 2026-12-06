import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom, walkWorld } from '#/domain'
import {
  TURN_SPEED,
  WALK_SPEED,
  eyeView,
  minPressSeconds,
  poseOf,
} from './walkCamera'
import { MAX_FRAME, walkFrame } from './walkFrame'
import type { WalkKey } from './walkCamera'

const room = createRectRoom({ x: 0, y: 0, width: 12000, depth: 3000 })
const world = walkWorld({ ...createEmptyPlan(), rooms: [room] })
const start = eyeView({
  position: { x: 1000, y: 1500 },
  heading: { x: 1, y: 0 },
})

function walkFor(
  delta: number,
  keys: WalkKey[],
  early: WalkKey[] = [],
  ages: Map<WalkKey, number> = new Map(),
) {
  return walkFrame({
    view: start,
    world,
    held: new Set(keys),
    done: new Map(),
    early: new Set(early),
    ages,
    delta,
  })
}

describe('walkFrame', () => {
  it('walks by the time the frame took, not by the frame', () => {
    const x = (delta: number) =>
      poseOf(walkFor(delta, ['forward']).view).position.x
    expect(x(1 / 60) - 1000).toBeCloseTo(WALK_SPEED / 60)
    // A slow machine draws few frames: each one walks farther, so the pace is the same.
    expect(x(0.4) - 1000).toBeCloseTo(WALK_SPEED * 0.4)
  })

  it('takes a long frame in short pieces, so turning while walking keeps its curve', () => {
    const slow = walkFor(0.4, ['forward', 'turnRight']).view
    let fast = start
    let done = new Map<WalkKey, number>()
    for (let i = 0; i < 4; i++) {
      const next = walkFrame({
        view: fast,
        world,
        held: new Set<WalkKey>(['forward', 'turnRight']),
        done,
        early: new Set(),
        ages: new Map(),
        delta: 0.1,
      })
      fast = next.view
      done = next.done
    }
    expect(poseOf(slow).position.x).toBeCloseTo(poseOf(fast).position.x)
    expect(poseOf(slow).position.y).toBeCloseTo(poseOf(fast).position.y)
  })

  it('counts a frame longer than the limit (a tab back from the background) as the limit', () => {
    const x = poseOf(walkFor(5, ['forward']).view).position.x
    expect(x - 1000).toBeCloseTo(WALK_SPEED * MAX_FRAME)
  })

  it('makes a quick tap its whole step even in one long frame, and lets it go once', () => {
    const result = walkFor(0.4, ['forward'], ['forward'])
    expect(poseOf(result.view).position.x - 1000).toBeCloseTo(
      WALK_SPEED * minPressSeconds('forward'),
    )
    expect(result.finished).toEqual(['forward'])
  })
  it('acts a key only from the moment it went down, not over the idle time before (frames on demand)', () => {
    const result = walkFor(
      0.5,
      ['turnLeft', 'forward'],
      [],
      new Map([
        ['turnLeft', 0.02],
        ['forward', 0.3],
      ]),
    )
    const pose = poseOf(result.view)
    const turned = Math.atan2(-pose.heading.y, pose.heading.x)
    expect(turned).toBeCloseTo(TURN_SPEED * 0.02)
    expect(
      Math.hypot(pose.position.x - 1000, pose.position.y - 1500),
    ).toBeCloseTo(WALK_SPEED * 0.3, 0)
    expect(result.done.get('turnLeft')).toBeCloseTo(0.02)
  })
})
