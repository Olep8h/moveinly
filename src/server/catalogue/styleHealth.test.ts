import { describe, expect, it } from 'vitest'
import { healthSummary } from './importHealth'
import { MAX_QUIET_FAILURES, styleAlerts } from './styleHealth'

const run = (scored: number, failed: number) => ({
  run: { scored, skipped: 0, failed },
})

describe('styleAlerts (M6)', () => {
  it('a run that threw fails the job', () => {
    expect(styleAlerts({ threw: 'model not found' })).toEqual([
      { rule: 'failed', message: 'the run threw: model not found' },
    ])
  })

  it('fails when more pictures failed than were scored, and over 50 of them', () => {
    expect(MAX_QUIET_FAILURES).toBe(50)
    expect(styleAlerts(run(10, 51)).map((alert) => alert.rule)).toEqual([
      'failures',
    ])
    expect(styleAlerts(run(0, 51))).toHaveLength(1)
  })

  it('is quiet below either bound', () => {
    // Not over 50: a few broken pictures on a short night.
    expect(styleAlerts(run(0, 50))).toEqual([])
    // Not more than were scored: a share of broken links in a big night.
    expect(styleAlerts(run(400, 400))).toEqual([])
    expect(styleAlerts(run(5000, 300))).toEqual([])
    expect(styleAlerts(run(0, 0))).toEqual([])
  })

  it('reads in the log as the import’s summary does', () => {
    expect(healthSummary('style scores', styleAlerts(run(3, 60)))).toBe(
      'style scores: ALERT\n  - failures: 60 pictures failed, 3 scored (and 0 skipped)',
    )
  })
})
