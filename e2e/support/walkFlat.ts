import { accountProject, emptyPlan } from './accountProjects'

const door = (id: string, roomId: string, pointId: string, offset: number) => ({
  id,
  type: 'door',
  host: { kind: 'roomEdge', roomId, pointId },
  offset,
  width: 800,
  height: 2000,
  sillHeight: 0,
  hinge: 'start',
  swing: 'right',
  operation: 'swing',
})

/**
 * The walk's flat: a hall (2 × 1.5 m) with the entrance door in its top wall (its middle at x 1000),
 * and a kitchen (3 × 3 m) one wall to the right, behind a door in the hall's right wall (y 300 to 1100).
 * A walk starts at (1000, 600), looking down the plan.
 */
export const WALK_FLAT = {
  ...accountProject('8d1f6a2c-4b3e-4f0a-9c2d-1e5b7a9c3f21', 'Walk flat'),
  plan: {
    ...emptyPlan(),
    rooms: [
      {
        id: 'hall',
        name: 'Hall',
        kind: 'room',
        points: [
          { id: 'h-1', x: 0, y: 0 },
          { id: 'h-2', x: 2000, y: 0 },
          { id: 'h-3', x: 2000, y: 1500 },
          { id: 'h-4', x: 0, y: 1500 },
        ],
      },
      {
        id: 'kitchen',
        name: 'Kitchen',
        kind: 'room',
        points: [
          { id: 'k-1', x: 2150, y: 0 },
          { id: 'k-2', x: 5150, y: 0 },
          { id: 'k-3', x: 5150, y: 3000 },
          { id: 'k-4', x: 2150, y: 3000 },
        ],
      },
    ],
    openings: [
      door('entrance', 'hall', 'h-1', 600),
      door('kitchen-door', 'hall', 'h-2', 300),
    ],
  },
}
