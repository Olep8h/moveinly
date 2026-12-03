import { describe, expect, it } from 'vitest'
import { createEmptyPlan } from '#/domain'
import { editorEventsBetween } from './editorEvents'
import type { EditorMoment } from './editorEvents'
import type { Item, Room } from '#/domain'

const room = (id: string, budget?: Room['budget']): Room => ({
  id,
  name: 'Room',
  kind: 'room',
  points: [
    { id: `${id}-a`, x: 0, y: 0 },
    { id: `${id}-b`, x: 3000, y: 0 },
    { id: `${id}-c`, x: 3000, y: 3000 },
  ],
  ...(budget ? { budget } : {}),
})

const item = (id: string): Item =>
  ({ id, kind: 'sofa', name: 'Sofa' }) as unknown as Item

function moment(
  rooms: Room[] = [],
  items: Item[] = [],
  isShoppingListOpen = false,
): EditorMoment {
  return { plan: { ...createEmptyPlan(), rooms, items }, isShoppingListOpen }
}

describe('editorEventsBetween', () => {
  it('says nothing when nothing it counts has changed', () => {
    const before = moment([room('r1')])
    expect(editorEventsBetween(before, before)).toEqual([])
    expect(
      editorEventsBetween(before, { ...before, plan: { ...before.plan } }),
    ).toEqual([])
  })

  it('names a room drawn and an item added', () => {
    expect(editorEventsBetween(moment(), moment([room('r1')]))).toEqual([
      'room_drawn',
    ])
    expect(
      editorEventsBetween(
        moment([room('r1')]),
        moment([room('r1')], [item('i1')]),
      ),
    ).toEqual(['item_added'])
  })

  it('does not count a room or an item that went', () => {
    expect(
      editorEventsBetween(
        moment([room('r1'), room('r2')], [item('i1')]),
        moment([room('r1')]),
      ),
    ).toEqual([])
  })

  it('names a budget set or changed, not one cleared', () => {
    const czk = (amount: number) => ({ amount, currency: 'CZK' })
    expect(
      editorEventsBetween(
        moment([room('r1')]),
        moment([room('r1', czk(5_000_000))]),
      ),
    ).toEqual(['budget_set'])
    expect(
      editorEventsBetween(
        moment([room('r1', czk(5_000_000))]),
        moment([room('r1', czk(6_000_000))]),
      ),
    ).toEqual(['budget_set'])
    expect(
      editorEventsBetween(
        moment([room('r1', czk(5_000_000))]),
        moment([room('r1')]),
      ),
    ).toEqual([])
  })

  it('names the shopping list opened, not closed', () => {
    expect(editorEventsBetween(moment(), moment([], [], true))).toEqual([
      'shopping_list_opened',
    ])
    expect(editorEventsBetween(moment([], [], true), moment())).toEqual([])
  })
})
