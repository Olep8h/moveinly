import { describe, expect, it } from 'vitest'
import { hostLanes } from './hostLanes'

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

describe('hostLanes', () => {
  it('at most two requests at a time to one host, a pause after each; other hosts do not wait', async () => {
    const pauses: number[] = []
    const polite = hostLanes({
      perHost: 2,
      pauseMs: 500,
      wait: (ms) => {
        pauses.push(ms)
        return sleep(30)
      },
    })
    let active = 0
    let most = 0
    const events: string[] = []
    const task = (name: string) => async () => {
      active++
      most = Math.max(most, active)
      events.push(`start ${name}`)
      await sleep(10)
      active--
      events.push(`end ${name}`)
      return name
    }
    const results = await Promise.all([
      polite('https://a.test/1', task('a1')),
      polite('https://a.test/2', task('a2')),
      polite('https://a.test/3', task('a3')),
      polite('https://b.test/1', task('b1')),
    ])
    expect(results).toEqual(['a1', 'a2', 'a3', 'b1'])
    expect(most).toBe(3) // a1, a2 and b1
    // a3 starts only after a lane's pause, not as soon as a1 ends.
    expect(events.indexOf('start a3')).toBeGreaterThan(events.indexOf('end a1'))
    expect(events.indexOf('start b1')).toBeLessThan(events.indexOf('end a1'))
    expect(pauses.every((ms) => ms === 500)).toBe(true)
  })

  it('a failed request frees its lane after the pause too', async () => {
    const polite = hostLanes({ perHost: 1, pauseMs: 1, wait: () => sleep(1) })
    await expect(
      polite('https://a.test/1', () => Promise.reject(new Error('down'))),
    ).rejects.toThrow('down')
    await expect(
      polite('https://a.test/2', () => Promise.resolve('ok')),
    ).resolves.toBe('ok')
  })
})
