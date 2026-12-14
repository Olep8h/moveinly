import { describe, expect, it } from 'vitest'
import { FULL_CROP } from './prepare'
import {
  START,
  flowReducer,
  heldPicture,
  isOffline,
  stepNumberOf,
} from './flow'
import type { Draft } from '#/domain'
import type { FlowEvent, FlowState, SheetPicture, SourcePicture } from './flow'

const picture = {
  name: 'plan.jpg',
  bytes: 1000,
  width: 400,
  height: 300,
  image: {} as ImageBitmap,
} satisfies SourcePicture
const sheet: SheetPicture = {
  name: 'plan.jpg',
  width: 2000,
  height: 1500,
  data: new ArrayBuffer(0),
  type: 'image/jpeg',
  url: 'blob:sheet',
}
const draft = { kind: 'floor-plan', rooms: [] } as unknown as Draft

const run = (events: FlowEvent[], from: FlowState = START) =>
  events.reduce(flowReducer, from)

const prepared = run([{ type: 'chose-picture', picture }])
const reading = run(
  [
    { type: 'send', sheet, now: 1 },
    { type: 'started', id: 'g1', now: 2 },
  ],
  prepared,
)

describe('choosing', () => {
  it('a picture goes to prepare, uncropped and upright', () => {
    expect(prepared).toMatchObject({
      step: 'prepare',
      turns: 0,
      crop: FULL_CROP,
      pdf: null,
    })
  })
  it('a PDF asks for its page first, then prepares that page', () => {
    const pdf = { name: 'b.pdf', bytes: 1, pageCount: 4 }
    const pages = run([
      { type: 'chose-pdf', pdf },
      { type: 'pick-page', page: 9 },
    ])
    expect(pages).toMatchObject({ step: 'pages', page: 4 })
    const page = run([{ type: 'page-ready', picture }], pages)
    expect(page).toMatchObject({ step: 'prepare', pdf: { page: 4 } })
    expect(run([{ type: 'back-to-pages' }], page)).toMatchObject({
      step: 'pages',
      page: 4,
    })
  })
  it('a file that cannot be used says why and stays at the start', () => {
    expect(run([{ type: 'choose-failed', error: 'password' }])).toEqual({
      step: 'choose',
      error: 'password',
    })
  })
})

describe('preparing', () => {
  it('turns the picture and its crop together', () => {
    const cropped = run(
      [
        { type: 'crop', crop: { left: 0.1, top: 0, right: 1, bottom: 1 } },
        { type: 'turn', by: 1 },
      ],
      prepared,
    )
    expect(cropped).toMatchObject({ turns: 1, crop: { top: 0.1, left: 0 } })
    expect(run([{ type: 'reset-crop' }], cropped)).toMatchObject({
      crop: FULL_CROP,
    })
  })
})

describe('sending', () => {
  it('can be cancelled before the answer, back to the same preparation', () => {
    const turned = run([{ type: 'turn', by: 1 }], prepared)
    const sending = run([{ type: 'send', sheet, now: 1 }], turned)
    expect(stepNumberOf(sending)).toBe(3)
    expect(run([{ type: 'cancel-send' }], sending)).toEqual({
      ...turned,
      cropping: false,
    })
  })
  it('refused, it keeps the preparation to try again', () => {
    const refused = run(
      [
        { type: 'send', sheet, now: 1 },
        { type: 'refused', reason: 'unavailable' },
      ],
      prepared,
    )
    expect(refused).toMatchObject({ step: 'refused', reason: 'unavailable' })
  })
})

describe('reading', () => {
  it('follows the counts, which only grow', () => {
    const later = run(
      [
        {
          type: 'polled',
          status: {
            state: 'running',
            phase: 'writing',
            rooms: 5,
            openings: 0,
            startedAt: '',
          },
        },
        {
          type: 'polled',
          status: {
            state: 'running',
            phase: 'writing',
            rooms: 4,
            openings: 2,
            startedAt: '',
          },
        },
      ],
      reading,
    )
    expect(later).toMatchObject({
      step: 'reading',
      progress: { rooms: 5, openings: 2 },
    })
  })
  it('says the connection is lost after a few missed polls, and forgets it on an answer', () => {
    const missed = run(
      [
        { type: 'poll-missed' },
        { type: 'poll-missed' },
        { type: 'poll-missed' },
      ],
      reading,
    )
    expect(isOffline(missed)).toBe(true)
    const back = run(
      [
        {
          type: 'polled',
          status: {
            state: 'running',
            phase: 'thinking',
            rooms: 0,
            openings: 0,
            startedAt: '',
          },
        },
      ],
      missed,
    )
    expect(isOffline(back)).toBe(false)
  })
  it('ends in the draft, a failure, or nothing', () => {
    expect(
      run(
        [{ type: 'polled', status: { state: 'done', draft, attemptsLeft: 3 } }],
        reading,
      ),
    ).toMatchObject({
      step: 'result',
      id: 'g1',
      attemptsLeft: 3,
      mmPerPixel: null,
    })
    expect(
      run(
        [
          {
            type: 'polled',
            status: {
              state: 'failed',
              reason: 'failed',
              counted: true,
              attemptsLeft: 2,
            },
          },
        ],
        reading,
      ),
    ).toMatchObject({
      step: 'failed',
      counted: true,
      attemptsLeft: 2,
      sheet,
    })
    expect(
      run([{ type: 'polled', status: { state: 'gone' } }], reading),
    ).toEqual({ step: 'gone' })
    expect(
      run(
        [
          {
            type: 'polled',
            status: { state: 'session', reason: 'signed-out' },
          },
        ],
        reading,
      ),
    ).toEqual({ step: 'session', reason: 'signed-out', id: 'g1' })
  })
  it('a reading started earlier resumes without a preparation to go back to', () => {
    const resumed = run(
      [{ type: 'resumed', id: 'g2', sheet, startedAt: 5, turns: { 4: 1 } }],
      { step: 'resuming' },
    )
    expect(resumed).toMatchObject({ step: 'reading', id: 'g2' })
    expect(heldPicture(resumed)).toBeNull()
  })
})

describe('the decoded picture', () => {
  it('is held while preparing and sending, and let go of once the reading has started', () => {
    expect(heldPicture(prepared)).toBe(picture)
    const sending = run([{ type: 'send', sheet, now: 1 }], prepared)
    expect(heldPicture(sending)).toBe(picture)
    expect(
      heldPicture(run([{ type: 'refused', reason: 'not-sent' }], sending)),
    ).toBe(picture)
    expect(
      heldPicture(run([{ type: 'started', id: 'g1', now: 2 }], sending)),
    ).toBeNull()
    expect(heldPicture(reading)).toBeNull()
  })
})

describe('the result', () => {
  it('takes the scale the person set', () => {
    const result = run(
      [
        { type: 'polled', status: { state: 'done', draft, attemptsLeft: 3 } },
        { type: 'calibrated', mmPerPixel: 12.5 },
      ],
      reading,
    )
    expect(result).toMatchObject({ step: 'result', mmPerPixel: 12.5 })
    expect(stepNumberOf(result)).toBe(4)
  })
  it('counts the turns of its doors, on top of those kept from before a reload', () => {
    const done = {
      type: 'polled',
      status: { state: 'done', draft, attemptsLeft: 3 },
    } as const
    expect(run([done], reading)).toMatchObject({ turns: {} })
    const result = run(
      [
        { type: 'resumed', id: 'g2', sheet, startedAt: 5, turns: { 4: 1 } },
        done,
        { type: 'turn-door', index: 4 },
        { type: 'turn-door', index: 0 },
        { type: 'calibrated', mmPerPixel: 12.5 },
      ],
      { step: 'resuming' },
    )
    expect(result).toMatchObject({ step: 'result', turns: { 0: 1, 4: 2 } })
  })
  it('"Try again" goes back to the same preparation', () => {
    expect(
      run(
        [
          {
            type: 'try-again',
            back: { ...prepared, step: 'prepare' } as never,
          },
        ],
        reading,
      ),
    ).toMatchObject({ step: 'prepare', picture })
  })
})
