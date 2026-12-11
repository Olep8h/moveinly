import { describe, expect, it } from 'vitest'
import { fromDraft } from './fromDraft'
import { roomName } from './names'

describe('roomName', () => {
  it.each([
    ['01 Hall', 'Hall'],
    ['1.02 Kuchyň', 'Kuchyň'],
    ['A2.7.1 Obývací pokoj', 'Obývací pokoj'],
    ['02.5.1 Obývací pokoj + KK', 'Obývací pokoj + KK'],
    ['M4 Koupelna a WC', 'Koupelna a WC'],
    ['1. Pokoj', 'Pokoj'],
    ['07) Balkón', 'Balkón'],
    ['Ložnice (02.5.3)', 'Ložnice'],
    ['Hall (01)', 'Hall'],
    ['Koupelna (M4)', 'Koupelna'],
    ['  03   Pokoj ', 'Pokoj'],
  ])('takes the booklet number off “%s”', (raw, name) => {
    expect(roomName(raw)).toBe(name)
  })

  it.each([
    ['Bedroom 2', 'Bedroom 2'],
    ['Bedroom (2)', 'Bedroom (2)'],
    ['Pokoj 1+kk', 'Pokoj 1+kk'],
    ['3D studio', '3D studio'],
    ['WC', 'WC'],
    ['01', '01'],
    ['A2.7.1', 'A2.7.1'],
  ])('keeps “%s” as it is', (raw, name) => {
    expect(roomName(raw)).toBe(name)
  })
})

describe('fromDraft: room names', () => {
  it('gives the plan the names without booklet numbers, in its warnings too', () => {
    const result = fromDraft(
      {
        labels: [],
        kind: 'floor-plan',
        levelsOnSheet: 1,
        warnings: [
          { code: 'height-step', room: '1.02 Obývací pokoj', text: 'Step.' },
        ],
        scale: {
          mmPerPixel: 10,
          source: 'dimension',
          evidence: '',
          readings: [],
        },
        outline: null,
        rooms: [
          {
            id: 'r1',
            name: '1.02 Obývací pokoj',
            kind: 'room',
            labelledArea: null,
            contour: [
              { x: 100, y: 100 },
              { x: 400, y: 100 },
              { x: 400, y: 400 },
              { x: 100, y: 400 },
            ],
          },
        ],
        openings: [],
      },
      { width: 1000, height: 800 },
    )
    if (result.status !== 'ok') throw new Error(result.status)
    expect(result.plan.rooms[0].name).toBe('Obývací pokoj')
    expect(result.warnings).toContainEqual({
      code: 'height-step',
      room: 'Obývací pokoj',
    })
  })
})
