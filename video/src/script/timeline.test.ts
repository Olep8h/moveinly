import { describe, expect, it } from 'vitest'
import { FPS } from '../motion/time'
import { messageKeys } from '../text/messages'
import { SCENES, VARIANT_IDS } from './scenes'
import type { VariantId } from './scenes'
import { durationOf, stillFrameOf, timelineOf } from './timeline'

describe('the script', () => {
  it('has unique scene ids', () => {
    const ids = SCENES.map((scene) => scene.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('names only scenes that exist', () => {
    for (const variant of VARIANT_IDS)
      expect(() => timelineOf(variant)).not.toThrow()
  })

  it('names only texts that exist', () => {
    const keys = new Set(messageKeys('cs'))
    for (const scene of SCENES)
      for (const key of Object.values(scene.texts)) expect(keys).toContain(key)
  })

  it('gives every scene at least a second', () => {
    for (const scene of SCENES)
      expect(scene.durationInFrames).toBeGreaterThanOrEqual(FPS)
  })

  it('keeps the variants to their lengths', () => {
    const seconds = (variant: VariantId) => durationOf(variant) / FPS
    expect(seconds('A1')).toBeGreaterThanOrEqual(19)
    expect(seconds('A1')).toBeLessThanOrEqual(22)
    expect(seconds('A2')).toBeGreaterThanOrEqual(10)
    expect(seconds('A2')).toBeLessThanOrEqual(12)
    expect(seconds('A3')).toBeGreaterThanOrEqual(14)
    expect(seconds('A3')).toBeLessThanOrEqual(16.5)
  })

  it('places scenes one after another', () => {
    const timeline = timelineOf('A1')
    timeline.forEach((placed, index) => {
      if (index === 0) return expect(placed.from).toBe(0)
      const before = timeline[index - 1]
      expect(placed.from).toBe(before.from + before.scene.durationInFrames)
    })
  })

  it('keeps a caption on screen across scenes that share it', () => {
    const [, , reading, draft, furniture] = timelineOf('A3')
    expect(reading.captionStays).toBe(false)
    expect(reading.captionGoesOn).toBe(true)
    expect(draft.captionStays).toBe(true)
    expect(draft.captionGoesOn).toBe(false)
    expect(furniture.captionStays).toBe(false)
  })

  it('takes stills inside their scenes', () => {
    for (const variant of VARIANT_IDS)
      for (const placed of timelineOf(variant)) {
        const frame = stillFrameOf(placed)
        expect(frame).toBeGreaterThan(placed.from)
        expect(frame).toBeLessThan(placed.from + placed.scene.durationInFrames)
      }
  })
})
