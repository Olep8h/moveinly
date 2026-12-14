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
  const writing = checking || stage.phase === 'writing'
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
 * The caption over the picture while it is read: what the reading is busy with, from what the
 * server says (the model not started, thinking, writing; rooms and openings counted in its
 * answer so far) and, while the model thinks, how long it has been, since the answer then says
 * nothing more. A caption changes every dozen seconds or so at most, never on each count.
 */
export type ReadingCaption =
  | 'starting'
  | 'sheet'
  | 'labels'
  | 'layout'
  | 'long'
  | 'tracing'
  | 'openings'
  | 'checking'

/** While the model thinks: the whole sheet first, then the labels, then how the rooms fit. */
export const CAPTION_LABELS_FROM_MS = 15_000
export const CAPTION_LAYOUT_FROM_MS = 28_000
/** A reading that has not started writing by now takes longer than most (they take 30–40 s). */
export const CAPTION_LONG_FROM_MS = 75_000

/** Null while the picture is on its way (the list says so). */
export function readingCaptionOf(
  stage: ReadingStage,
  elapsedMs: number,
): ReadingCaption | null {
  if (stage.stage === 'sending') return null
  if (stage.stage === 'checking') return 'checking'
  if (stage.openings > 0) return 'openings'
  if (stage.phase === 'writing' || stage.rooms > 0) return 'tracing'
  if (elapsedMs >= CAPTION_LONG_FROM_MS) return 'long'
  if (stage.phase === 'waiting') return 'starting'
  if (elapsedMs >= CAPTION_LAYOUT_FROM_MS) return 'layout'
  if (elapsedMs >= CAPTION_LABELS_FROM_MS) return 'labels'
  return 'sheet'
}

/**
 * What the polite live region says: the caption as it changes, and once the openings come, how
 * many rooms were found (rooms are written before openings, so they are all there by then). Never
 * one sentence per room or per second.
 */
export type Announcement =
  | { key: 'sending' }
  | { key: 'caption'; caption: ReadingCaption }
  | { key: 'rooms'; count: number }
  | { key: 'checking'; rooms: number; openings: number }

export function announcementOf(
  stage: ReadingStage,
  elapsedMs: number,
): Announcement {
  if (stage.stage === 'sending') return { key: 'sending' }
  if (stage.stage === 'checking')
    return { key: 'checking', rooms: stage.rooms, openings: stage.openings }
  if (stage.openings > 0) return { key: 'rooms', count: stage.rooms }
  return {
    key: 'caption',
    caption: readingCaptionOf(stage, elapsedMs) ?? 'starting',
  }
}

/** Minutes and seconds since the start, as a clock shows them: "0:09", "1:05". */
export function elapsedText(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
