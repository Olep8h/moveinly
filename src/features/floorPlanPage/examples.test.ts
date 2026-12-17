import { describe, expect, it } from 'vitest'
import { roomsOfLayout } from '#/domain'
import {
  PANEL_FLAT,
  TWO_ROOM_FLAT,
  contractArea,
  czechNumber,
  doorSwing,
  roomArea,
  roomsTotal,
} from './examples'

const FLATS = { '2+kk': TWO_ROOM_FLAT, '3+1': PANEL_FLAT }

describe.each(Object.entries(FLATS))('the example %s', (_name, flat) => {
  it('has its rooms inside the flat, none over another', () => {
    for (const [i, a] of flat.rooms.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(0)
      expect(a.y).toBeGreaterThanOrEqual(0)
      expect(a.x + a.width).toBeLessThanOrEqual(flat.width)
      expect(a.y + a.depth).toBeLessThanOrEqual(flat.depth)
      for (const b of flat.rooms.slice(i + 1))
        expect(
          a.x + a.width <= b.x ||
            b.x + b.width <= a.x ||
            a.y + a.depth <= b.y ||
            b.y + b.depth <= a.y,
          `${a.name} and ${b.name}`,
        ).toBe(true)
    }
  })

  it('adds up: the rows as they are shown give the total as it is shown', () => {
    const rows = flat.rooms.reduce((sum, room) => sum + roomArea(room), 0)
    expect(czechNumber(rows, 2)).toBe(czechNumber(roomsTotal(flat), 2))
    expect(contractArea(flat)).toBeGreaterThan(roomsTotal(flat))
  })

  it('has every door in a wall: no room under its opening', () => {
    for (const door of flat.doors) {
      const [width, depth] = door.isUpright
        ? [door.thickness, door.length]
        : [door.length, door.thickness]
      for (const room of flat.rooms)
        expect(
          door.x + width <= room.x ||
            room.x + room.width <= door.x ||
            door.y + depth <= room.y ||
            room.y + room.depth <= door.y,
        ).toBe(true)
    }
  })
})

describe('what the page says of the examples', () => {
  it('2+kk: 48,81 m² of rooms, 50,0 m² in the contract, 1,19 m² of walls', () => {
    const rooms = roomsTotal(TWO_ROOM_FLAT)
    const contract = contractArea(TWO_ROOM_FLAT)
    expect(czechNumber(rooms, 2)).toBe('48,81')
    expect(czechNumber(contract, 1)).toBe('50,0')
    expect(czechNumber(contract - rooms, 2)).toBe('1,19')
    expect(TWO_ROOM_FLAT.rooms).toHaveLength(roomsOfLayout('2+kk').length)
  })

  it('3+1: 70,59 and 73,4 m²; the hall and the corridor are 130 cm wide', () => {
    expect(czechNumber(roomsTotal(PANEL_FLAT), 2)).toBe('70,59')
    expect(czechNumber(contractArea(PANEL_FLAT), 1)).toBe('73,4')
    const sideOf = (name: string) => {
      const room = PANEL_FLAT.rooms.find((one) => one.name === name)
      return room && Math.min(room.width, room.depth)
    }
    expect(sideOf('Předsíň')).toBe(1300)
    expect(sideOf('Chodba')).toBe(1300)
    // Two modules of 3.6 m less a wall of 14 cm.
    expect(PANEL_FLAT.width).toBe(2 * 3460 + 140)
  })
})

describe('a door drawn open', () => {
  it('turns from its hinge to the other end of the opening', () => {
    expect(
      doorSwing({
        x: 0,
        y: 100,
        length: 800,
        thickness: 80,
        isUpright: false,
        hinge: 'start',
        into: 'before',
      }),
    ).toBe('M0 100L0 -700A800 800 0 0 1 800 100')
    expect(
      doorSwing({
        x: 0,
        y: 0,
        length: 900,
        thickness: 300,
        isUpright: true,
        hinge: 'end',
        into: 'after',
      }),
    ).toBe('M300 900L1200 900A900 900 0 0 0 300 0')
  })
})
