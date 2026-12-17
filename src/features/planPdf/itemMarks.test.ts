import { expect, it } from 'vitest'
import { createItem, footprintContainsPoint } from '#/domain'
import { itemMarkPoints } from './itemMarks'

const piece = (width: number, depth: number, height: number) =>
  createItem({
    kind: 'table',
    name: '',
    x: 1000,
    y: 1000,
    width,
    depth,
    height,
    color: '#aabbcc',
  })

it('puts the number of a rug where the table on it does not cover it', () => {
  const rug = piece(2400, 1600, 10)
  const table = piece(1100, 600, 420)
  const [onRug, onTable] = itemMarkPoints([rug, table])
  expect(onTable).toEqual({ x: 1000, y: 1000 })
  expect(footprintContainsPoint(rug, onRug)).toBe(true)
  expect(footprintContainsPoint(table, onRug)).toBe(false)
})

it('stays in the middle of a piece that is covered whole', () => {
  const [low] = itemMarkPoints([piece(500, 500, 400), piece(2000, 900, 800)])
  expect(low).toEqual({ x: 1000, y: 1000 })
})
