import { describe, expect, it } from 'vitest'
import {
  QUIET_MIN_SEEN,
  acceptedShrinks,
  healthSummary,
  importAlerts,
  sharpDrop,
} from './importHealth'
import type { LoggedRun } from './importHealth'

const run = (extra: Partial<LoggedRun> = {}): LoggedRun => ({
  complete: true,
  seen: 1000,
  created: 3,
  changed: 40,
  suspicious: false,
  error: null,
  ...extra,
})
const rules = (...args: Parameters<typeof importAlerts>) =>
  importAlerts(...args).map((alert) => alert.rule)

describe('importAlerts', () => {
  it('a healthy night raises nothing', () => {
    expect(importAlerts({ run: run(), previous: run() })).toEqual([])
  })

  it('the first run of a shop raises nothing', () => {
    expect(importAlerts({ run: run(), previous: null })).toEqual([])
  })

  it('a run that threw', () => {
    const alerts = importAlerts({
      threw: 'the feed answered 503',
      run: run({ complete: false, error: 'the feed answered 503' }),
      previous: run(),
    })
    expect(alerts.map((alert) => alert.rule)).toEqual(['failed'])
    expect(alerts[0].message).toContain('the feed answered 503')
  })

  it('a run that threw before it was logged', () => {
    expect(
      rules({ threw: 'DATABASE gone', run: null, previous: run() }),
    ).toEqual(['failed'])
  })

  it('a run that did not throw but was not logged', () => {
    expect(rules({ run: null, previous: run() })).toEqual(['not-logged'])
  })

  it('an error stored in the run', () => {
    expect(
      rules({
        run: run({ complete: false, error: 'timeout' }),
        previous: run(),
      }),
    ).toEqual(['error'])
  })

  it('an incomplete run without an error', () => {
    expect(rules({ run: run({ complete: false }), previous: run() })).toEqual([
      'incomplete',
    ])
  })

  it("a run the store found suspicious (under half of the shop's products)", () => {
    expect(
      rules({ run: run({ seen: 400, suspicious: true }), previous: run() }),
    ).toEqual(['suspicious', 'drop'])
  })

  it('a drop of more than 30% against the previous complete run', () => {
    expect(rules({ run: run({ seen: 699 }), previous: run() })).toEqual([
      'drop',
    ])
    expect(rules({ run: run({ seen: 700 }), previous: run() })).toEqual([])
  })

  it('no drop is measured against an incomplete run or from an incomplete one', () => {
    expect(
      rules({ run: run({ seen: 10 }), previous: run({ complete: false }) }),
    ).toEqual([])
    expect(
      rules({
        run: run({ complete: false, seen: 10, error: 'broke off' }),
        previous: run(),
      }),
    ).toEqual(['error'])
  })

  it('a large shop with nothing new or changed two complete runs in a row', () => {
    const quiet = { created: 0, changed: 0 }
    expect(rules({ run: run(quiet), previous: run(quiet) })).toEqual(['stale'])
  })

  it('one quiet run is not enough (a second run on the same day sees the same feed)', () => {
    expect(
      rules({ run: run({ created: 0, changed: 0 }), previous: run() }),
    ).toEqual([])
  })

  it('a small shop may be quiet', () => {
    const quiet = { created: 0, changed: 0, seen: QUIET_MIN_SEEN - 1 }
    expect(rules({ run: run(quiet), previous: run(quiet) })).toEqual([])
  })
})

describe('a shrink the owner accepted', () => {
  it('raises no drop for that run', () => {
    expect(
      rules({ run: run({ seen: 400 }), previous: run(), acceptedShrink: true }),
    ).toEqual([])
  })

  it('still tells a failed or broken run', () => {
    expect(
      rules({
        threw: 'gone',
        run: null,
        previous: run(),
        acceptedShrink: true,
      }),
    ).toEqual(['failed'])
    expect(
      rules({
        run: run({ complete: false, error: 'broke off' }),
        previous: run(),
        acceptedShrink: true,
      }),
    ).toEqual(['error'])
  })
})

describe('acceptedShrinks', () => {
  const shops = ['bonami-cz', 'kondela-sk'] as const

  it('reads shop ids separated by commas', () => {
    expect(acceptedShrinks(undefined, shops)).toEqual(new Set())
    expect(acceptedShrinks('', shops)).toEqual(new Set())
    expect(acceptedShrinks(' bonami-cz , kondela-sk,', shops)).toEqual(
      new Set(['bonami-cz', 'kondela-sk']),
    )
  })

  it('refuses a name that is not a shop, so a typo does not pass unnoticed', () => {
    expect(() => acceptedShrinks('bonami', shops)).toThrow(
      'CATALOGUE_ACCEPT_SHRINK: unknown shop "bonami"',
    )
  })
})

describe('sharpDrop', () => {
  it('is a drop of more than the share given', () => {
    expect(sharpDrop(69, 100, 0.3)).toBe(true)
    expect(sharpDrop(70, 100, 0.3)).toBe(false)
    expect(sharpDrop(0, 0, 0.3)).toBe(false)
  })
})

describe('healthSummary', () => {
  it('says ok, or names every rule', () => {
    expect(healthSummary('bonami-cz', [])).toBe('bonami-cz: ok')
    expect(
      healthSummary('bonami-cz', [
        { rule: 'drop', message: 'saw 10, the run before 100' },
        { rule: 'stale', message: 'nothing changed' },
      ]),
    ).toBe(
      'bonami-cz: ALERT\n  - drop: saw 10, the run before 100\n  - stale: nothing changed',
    )
  })
})
