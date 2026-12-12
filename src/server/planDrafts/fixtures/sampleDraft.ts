// A made-up draft of a made-up flat (two rooms, a door, a window, a passage) for the tests of S2.
// No real plan and no real answer of the model is ever committed (the repository is public).
import type { Draft } from '#/domain'

export const SAMPLE_DRAFT: Draft = {
  labels: [
    { text: 'Room 1  12.0 m²', at: { x: 200, y: 200 } },
    { text: '4000', at: { x: 200, y: 40 } },
  ],
  kind: 'floor-plan',
  levelsOnSheet: 1,
  warnings: [
    {
      code: 'scale-doubt',
      room: null,
      text: 'One dimension disagrees with the others.',
    },
  ],
  scale: {
    mmPerPixel: 10,
    source: 'dimension',
    evidence: '4000 over 400 px',
    readings: [],
  },
  outline: [
    { x: 85, y: 85 },
    { x: 815, y: 85 },
    { x: 815, y: 415 },
    { x: 85, y: 415 },
  ],
  rooms: [
    {
      id: null,
      name: 'Room 1',
      kind: 'room',
      labelledArea: 12,
      contour: [
        { x: 100, y: 100 },
        { x: 500, y: 100 },
        { x: 500, y: 400 },
        { x: 100, y: 400 },
      ],
    },
    {
      id: null,
      name: 'Room 2',
      kind: 'room',
      labelledArea: null,
      contour: [
        { x: 510, y: 100 },
        { x: 800, y: 100 },
        { x: 800, y: 400 },
        { x: 510, y: 400 },
      ],
    },
  ],
  openings: [
    {
      type: 'door',
      from: { x: 500, y: 200 },
      to: { x: 510, y: 280 },
      opensInto: null,
      hingeEnd: null,
      leaves: null,
    },
    {
      type: 'window',
      from: { x: 200, y: 100 },
      to: { x: 350, y: 100 },
      opensInto: null,
      hingeEnd: null,
      leaves: null,
    },
    {
      type: 'passage',
      from: { x: 600, y: 400 },
      to: { x: 700, y: 400 },
      opensInto: null,
      hingeEnd: null,
      leaves: null,
    },
  ],
}
