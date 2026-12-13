import { describe, expect, it } from 'vitest'
import { loudnessIn, silencesIn, speechIn } from './levels'

describe('speechIn', () => {
  const speech = (log: string, seconds: number) =>
    speechIn(silencesIn(log, seconds), seconds)

  it('leaves out the silence at both ends, not the one inside', () => {
    const log = [
      '[silencedetect @ 0x1] silence_start: 0',
      '[silencedetect @ 0x1] silence_end: 0.3 | silence_duration: 0.3',
      '[silencedetect @ 0x1] silence_start: 1',
      '[silencedetect @ 0x1] silence_end: 1.4 | silence_duration: 0.4',
      '[silencedetect @ 0x1] silence_start: 2.5',
    ].join('\n')
    expect(silencesIn(log, 3)).toEqual([
      { start: 0, end: 0.3 },
      { start: 1, end: 1.4 },
      { start: 2.5, end: 3 },
    ])
    expect(speech(log, 3).start).toBeCloseTo(0.26)
    expect(speech(log, 3).end).toBeCloseTo(2.54)
  })

  it('takes the whole recording when it has no silence at its ends', () => {
    expect(speech('', 2)).toEqual({ start: 0, end: 2 })
    expect(speech('silence_start: 1\nsilence_end: 1.4', 2)).toEqual({
      start: 0,
      end: 2,
    })
  })

  it('refuses a silent recording', () => {
    expect(() => speech('silence_start: 0', 2)).toThrow('silent')
    expect(() => speech('silence_start: 0\nsilence_end: 2', 2)).toThrow(
      'silent',
    )
  })
})

describe('loudnessIn', () => {
  const log = `[Parsed_loudnorm_0 @ 0x1]
{
	"input_i" : "-23.10",
	"input_tp" : "-4.20",
	"input_lra" : "3.00",
	"input_thresh" : "-33.50",
	"output_i" : "-16.05",
	"output_tp" : "-2.00",
	"output_lra" : "2.80",
	"output_thresh" : "-26.30",
	"normalization_type" : "dynamic",
	"target_offset" : "0.05"
}`

  it('reads either side of the report', () => {
    expect(loudnessIn(log, 'input')).toMatchObject({
      lufs: -23.1,
      truePeakDb: -4.2,
      offset: 0.05,
    })
    expect(loudnessIn(log, 'output').lufs).toBe(-16.05)
  })

  it('refuses silence and a log without a report', () => {
    expect(() => loudnessIn(log.replace('-23.10', '-inf'), 'input')).toThrow(
      'silent',
    )
    expect(() => loudnessIn('nothing', 'input')).toThrow('No loudness')
  })
})
