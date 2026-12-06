// What the reading step shows: only what really happened, in order (the picture prepared and
// sent, the model reading, rooms and openings as the server counts them in the answer so far,
// our check). No percentage, no guessed bar. Pure.
import type { ReadingPhase } from './remote'

export type ReadingStage =
  | { stage: 'sending' }
  | { stage: 'reading'; phase: ReadingPhase; rooms: number; openings: number }
  | { stage: 'checking'; rooms: number; openings: number }

export type LineState = 'done' | 'active' | 'waiting'

export type ProgressLine =
  | { id: 'prepared'; state: LineState }
  | { id: 'sent'; state: LineState }
  | { id: 'reading'; state: LineState }
  | { id: 'rooms'; state: LineState; count: number }
  | { id: 'openings'; state: LineState; count: number }
  | { id: 'checking'; state: LineState }

/** The lines before the mark "from here the attempt counts", and those after it. */
export function progressLines(stage: ReadingStage): {
  before: ProgressLine[]
  after: ProgressLine[]
} {
  if (stage.stage === 'sending')
    return {
      before: [
        { id: 'prepared', state: 'done' },
        { id: 'sent', state: 'active' },
      ],
      after: [
        { id: 'reading', state: 'waiting' },
        { id: 'rooms', state: 'waiting', count: 0 },
        { id: 'openings', state: 'waiting', count: 0 },
        { id: 'checking', state: 'waiting' },
      ],
    }
  const checking = stage.stage === 'checking'
  const { rooms, openings } = stage
  const writing =
    checking || (stage.stage === 'reading' && stage.phase === 'writing')
  return {
    before: [{ id: 'sent', state: 'done' }],
    after: [
      { id: 'reading', state: writing || rooms > 0 ? 'done' : 'active' },
      {
        id: 'rooms',
        state:
          checking || openings > 0 ? 'done' : rooms > 0 ? 'active' : 'waiting',
        count: rooms,
      },
      {
        id: 'openings',
        state: checking ? 'done' : openings > 0 ? 'active' : 'waiting',
        count: openings,
      },
      { id: 'checking', state: checking ? 'active' : 'waiting' },
    ],
  }
}

/**
 * What the polite live region says: one sentence per step reached, not one per room, so a screen
 * reader hears "Rooms found: 6" once the rooms are written, not every count on the way.
 */
export type Announcement =
  | { key: 'sending' }
  | { key: 'reading' }
  | { key: 'rooms'; count: number }
  | { key: 'checking'; rooms: number; openings: number }

export function announcementOf(stage: ReadingStage): Announcement {
  if (stage.stage === 'sending') return { key: 'sending' }
  if (stage.stage === 'checking')
    return { key: 'checking', rooms: stage.rooms, openings: stage.openings }
  // Rooms are written before openings: once an opening comes, the rooms are all there.
  if (stage.openings > 0) return { key: 'rooms', count: stage.rooms }
  return { key: 'reading' }
}

/** Minutes and seconds since the start, as a clock shows them: "0:09", "1:05". */
export function elapsedText(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
