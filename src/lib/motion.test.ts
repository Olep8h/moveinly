import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MOTION, SPRING, springCurve, springProgress } from './motion'
import type { Spring } from './motion'

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8')
const root = css.slice(css.indexOf(':root {'))
const reduced = css.slice(
  css.indexOf('@media (prefers-reduced-motion: reduce)'),
)
/** A token's value, on one line (Prettier breaks a long `linear()` over several). */
const token = (source: string, name: string) =>
  new RegExp(`--${name}:\\s*([^;]+);`)
    .exec(source)?.[1]
    ?.replace(/\s+/g, ' ')
    .replace(/\( /g, '(')
    .replace(/,? \)/g, ')')
    .trim()

const DURATIONS = ['fast', 'base', 'slow', 'reveal', 'camera'] as const

describe('MOTION', () => {
  it('has the durations of the theme tokens', () => {
    for (const name of DURATIONS)
      expect(token(root, `duration-${name}`)).toBe(`${MOTION[name] * 1000}ms`)
  })

  it('makes every duration 0 under reduced motion', () => {
    for (const name of DURATIONS)
      expect(token(reduced, `duration-${name}`)).toBe('0ms')
  })

  it('has the curves of the theme tokens', () => {
    expect(token(root, 'ease-enter')).toBe(
      `cubic-bezier(${MOTION.enter.join(', ')})`,
    )
    expect(token(root, 'ease-move')).toBe(
      `cubic-bezier(${MOTION.move.join(', ')})`,
    )
  })

  it('has the springs of the theme tokens, sampled over `reveal`', () => {
    expect(token(root, 'ease-land')).toBe(
      springCurve(SPRING.land, MOTION.reveal),
    )
    expect(token(root, 'ease-settle')).toBe(
      springCurve(SPRING.settle, MOTION.reveal),
    )
  })
})

describe('springProgress', () => {
  it('starts at 0 and comes to rest at 1', () => {
    for (const spring of [SPRING.land, SPRING.settle]) {
      expect(springProgress(spring, 0)).toBe(0)
      expect(springProgress(spring, 2)).toBeCloseTo(1, 4)
    }
  })

  it('lets `land` overshoot a little (about 4.6%) and `settle` hardly at all', () => {
    const peak = (spring: Spring) =>
      Math.max(
        ...Array.from({ length: 600 }, (_, i) =>
          springProgress(spring, i / 1000),
        ),
      )
    expect(peak(SPRING.land)).toBeCloseTo(1.046, 2)
    expect(peak(SPRING.settle)).toBeLessThan(1.001)
  })

  it('is at rest by the end of `reveal`', () => {
    expect(springProgress(SPRING.land, MOTION.reveal)).toBeCloseTo(1, 2)
    expect(springProgress(SPRING.settle, MOTION.reveal)).toBeCloseTo(1, 2)
  })
})

describe('springCurve', () => {
  it('is a CSS linear() from 0 to 1 with the spring between', () => {
    const curve = springCurve(SPRING.land, 0.6, 4)
    expect(curve).toMatch(/^linear\(0, .+, 1\)$/)
    const points = curve.slice('linear('.length, -1).split(', ')
    expect(points).toHaveLength(5)
    expect(points[2]).toBe(`${round(springProgress(SPRING.land, 0.3))} 50%`)
  })
})

function round(value: number) {
  return Math.round(value * 1000) / 1000
}
