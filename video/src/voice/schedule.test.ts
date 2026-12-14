import { describe, expect, it } from 'vitest'
import { durationOf, sceneById } from '../script/timeline'
import {
  BETWEEN,
  END_TAIL,
  LEAD_IN,
  lengthOf,
  scheduleOf,
  TAIL,
} from './schedule'
import type { VoiceLine } from './voiceFile'

const line = (scene: string, seconds: number): VoiceLine => ({
  id: scene,
  scene,
  file: `${scene}.wav`,
  seconds,
  words: [{ text: 'slovo', start: 0, end: seconds }],
})

describe('scheduleOf', () => {
  it('keeps a scene its length when the voice is shorter', () => {
    const schedule = scheduleOf('A1', [line('plan-draw', 1)])
    expect(schedule[1].placed.scene.durationInFrames).toBe(120)
    expect(lengthOf(schedule)).toBe(durationOf('A1'))
  })

  it('stretches a scene to its voice and moves the ones after it', () => {
    const schedule = scheduleOf('A1', [line('a1-hook', 4.01)])
    const hook = LEAD_IN + 121 + TAIL
    expect(schedule[0].placed.scene.durationInFrames).toBe(hook)
    expect(schedule[1].placed.from).toBe(hook)
    expect(lengthOf(schedule)).toBe(
      durationOf('A1') + hook - sceneById('a1-hook').durationInFrames,
    )
  })

  it('plays two lines of a scene one after the other', () => {
    const [hook] = scheduleOf('A1', [line('a1-hook', 2), line('a1-hook', 1)])
    expect(hook.cues.map((cue) => cue.from)).toEqual([
      LEAD_IN,
      LEAD_IN + 60 + BETWEEN,
    ])
    expect(hook.placed.scene.durationInFrames).toBe(
      LEAD_IN + 60 + BETWEEN + 30 + TAIL,
    )
  })

  it('holds the end card longer', () => {
    const schedule = scheduleOf('A3', [line('end-card', 3)])
    expect(schedule.at(-1)?.placed.scene.durationInFrames).toBe(
      LEAD_IN + 90 + END_TAIL,
    )
  })

  it('takes away the texts the subtitles say, not the hook', () => {
    const schedule = scheduleOf('A1', [line('a1-hook', 1)])
    expect(schedule[0].placed.scene.texts.line1).toBe('a1_hook_1')
    expect(schedule[1].placed.scene.texts.caption).toBeUndefined()
    expect(schedule.at(-1)?.placed.scene.texts).toMatchObject({
      claim: undefined,
      url: 'end_url',
    })
  })

  it('refuses a line of another film', () => {
    expect(() => scheduleOf('A3', [line('a1-hook', 1)])).toThrow('a1-hook')
  })
})
