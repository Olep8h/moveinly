import { describe, expect, it } from 'vitest'
import {
  DATABASE_WARN_AT_MB,
  QUIET_MIN_SEEN,
  acceptedShrinks,
  databaseSizeUnreadWarning,
  databaseSizeWarning,
  healthSummary,
  importAlerts,
  importJobHealth,
  overdueAlerts,
  sharpDrop,
  warningAnnotation,
} from './importHealth'
import type { LoggedRun } from './importHealth'

const HOURS = 60 * 60 * 1000
const TONIGHT = new Date('2026-12-01T02:00:00Z')
const hoursBefore = (hours: number) =>
  new Date(TONIGHT.getTime() - hours * HOURS)
const run = (extra: Partial<LoggedRun> = {}): LoggedRun => ({
  startedAt: TONIGHT,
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
    expect(
      rules({
        run: run(quiet),
        previous: run({ ...quiet, startedAt: hoursBefore(24) }),
      }),
    ).toEqual(['stale'])
  })

  it('two quiet runs count only when they started at least 20 hours apart', () => {
    const quiet = { created: 0, changed: 0 }
    // Two manual runs on the same day see the same feed.
    expect(
      rules({
        run: run(quiet),
        previous: run({ ...quiet, startedAt: hoursBefore(3) }),
      }),
    ).toEqual([])
    expect(
      rules({
        run: run(quiet),
        previous: run({ ...quiet, startedAt: hoursBefore(19.9) }),
      }),
    ).toEqual([])
    expect(
      rules({
        run: run(quiet),
        previous: run({ ...quiet, startedAt: hoursBefore(20) }),
      }),
    ).toEqual(['stale'])
  })

  it('one quiet run is not enough (a second run on the same day sees the same feed)', () => {
    expect(
      rules({ run: run({ created: 0, changed: 0 }), previous: run() }),
    ).toEqual([])
  })

  it('a small shop may be quiet', () => {
    const quiet = { created: 0, changed: 0, seen: QUIET_MIN_SEEN - 1 }
    expect(
      rules({
        run: run(quiet),
        previous: run({ ...quiet, startedAt: hoursBefore(24) }),
      }),
    ).toEqual([])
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

describe('overdueAlerts', () => {
  const HOUR = 60 * 60 * 1000
  const now = new Date('2026-12-01T02:30:00Z')
  const ago = (hours: number) => new Date(now.getTime() - hours * HOUR)

  it('a shop whose last complete run is over 48 hours old', () => {
    const alerts = overdueAlerts({
      now,
      lastCompleteAt: ago(49),
      firstRunAt: ago(500),
    })
    expect(alerts.map((alert) => alert.rule)).toEqual(['overdue'])
    expect(alerts[0].message).toContain('2026-11-29T01:30:00.000Z')
  })

  it('48 hours or less is not overdue', () => {
    expect(
      overdueAlerts({ now, lastCompleteAt: ago(48), firstRunAt: ago(500) }),
    ).toEqual([])
  })

  it('a shop that never completed a run counts from its first run', () => {
    expect(
      overdueAlerts({ now, lastCompleteAt: null, firstRunAt: ago(49) }).map(
        (alert) => alert.rule,
      ),
    ).toEqual(['overdue'])
    expect(
      overdueAlerts({ now, lastCompleteAt: null, firstRunAt: ago(5) }),
    ).toEqual([])
  })

  it('a shop the log has never seen is not overdue (its own failure is the alert)', () => {
    expect(
      overdueAlerts({ now, lastCompleteAt: null, firstRunAt: null }),
    ).toEqual([])
  })
})

describe('importJobHealth', () => {
  it('lists skipped shops and passes when the imported ones are fine', () => {
    expect(
      importJobHealth([
        { shop: 'bonami-cz', alerts: [] },
        { shop: 'kondela-cz', skipped: 'FEED_KONDELA_CZ' },
      ]),
    ).toEqual({
      summary: 'bonami-cz: ok\nkondela-cz: skipped, FEED_KONDELA_CZ is not set',
      alerted: [],
      failed: false,
    })
  })

  it('fails when a shop has an alert', () => {
    const health = importJobHealth([
      { shop: 'bonami-cz', alerts: [{ rule: 'drop', message: 'fewer' }] },
      { shop: 'bonami-sk', alerts: [] },
    ])
    expect(health.alerted).toEqual(['bonami-cz'])
    expect(health.failed).toBe(true)
  })

  it('fails when no shop was imported at all', () => {
    const health = importJobHealth([
      { shop: 'bonami-cz', skipped: 'FEED_BONAMI_CZ' },
    ])
    expect(health.failed).toBe(true)
    expect(health.summary).toContain(
      'no shop was imported: no feed address is set',
    )
    expect(importJobHealth([]).failed).toBe(true)
  })
})

describe('databaseSizeWarning', () => {
  it('warns only over the threshold', () => {
    expect(DATABASE_WARN_AT_MB).toBe(300)
    expect(databaseSizeWarning(299)).toBeNull()
    expect(databaseSizeWarning(300)).toBeNull()
    expect(databaseSizeWarning(301)).toEqual({
      rule: 'database-size',
      message:
        'the database holds 301 MB, over 300 MB (the free plan ends at 512 MB)',
    })
  })

  it('takes another threshold', () => {
    expect(databaseSizeWarning(101, { warnAtMb: 100 })?.rule).toBe(
      'database-size',
    )
    expect(databaseSizeWarning(301, { warnAtMb: 400 })).toBeNull()
  })

  it('is a GitHub Actions annotation line', () => {
    expect(warningAnnotation({ rule: 'database-size', message: 'big' })).toBe(
      '::warning title=database-size::big',
    )
    expect(warningAnnotation({ rule: 'r', message: '50%\nmore' })).toBe(
      '::warning title=r::50%25%0Amore',
    )
  })

  it('escapes the title property', () => {
    expect(warningAnnotation({ rule: 'a:b,c', message: 'x' })).toBe(
      '::warning title=a%3Ab%2Cc::x',
    )
  })

  it('says when the size could not be read', () => {
    expect(databaseSizeUnreadWarning('timeout')).toEqual({
      rule: 'database-size-unread',
      message: 'the database size was not read: timeout',
    })
    const health = importJobHealth(
      [{ shop: 'bonami-cz', alerts: [] }],
      [databaseSizeUnreadWarning('timeout')],
    )
    expect(health.failed).toBe(false)
    expect(health.summary).toContain(
      'WARNING database-size-unread: the database size was not read: timeout',
    )
  })
})

describe('importJobHealth with warnings', () => {
  const warning = {
    rule: 'database-size',
    message: 'the database holds 301 MB',
  }

  it('prints a warning and does not fail the job for it', () => {
    const health = importJobHealth(
      [{ shop: 'bonami-cz', alerts: [] }],
      [warning],
    )
    expect(health.failed).toBe(false)
    expect(health.summary).toBe(
      'bonami-cz: ok\nWARNING database-size: the database holds 301 MB',
    )
  })

  it('still fails on an alert', () => {
    const health = importJobHealth(
      [{ shop: 'bonami-cz', alerts: [{ rule: 'drop', message: 'fewer' }] }],
      [warning],
    )
    expect(health.failed).toBe(true)
    expect(health.alerted).toEqual(['bonami-cz'])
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
