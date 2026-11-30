import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MOTION } from './motion'

const css = readFileSync(new URL('../../styles.css', import.meta.url), 'utf8')
const token = (name: string) =>
  new RegExp(`--${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim()

describe('MOTION', () => {
  it('has the durations of the theme tokens', () => {
    expect(token('duration-fast')).toBe(`${MOTION.fast * 1000}ms`)
    expect(token('duration-base')).toBe(`${MOTION.base * 1000}ms`)
    expect(token('duration-slow')).toBe(`${MOTION.slow * 1000}ms`)
  })

  it('has the curves of the theme tokens', () => {
    expect(token('ease-enter')).toBe(`cubic-bezier(${MOTION.enter.join(', ')})`)
    expect(token('ease-move')).toBe(`cubic-bezier(${MOTION.move.join(', ')})`)
  })
})
