// How far the model's answer has come, from the partial JSON as it streams: rooms and openings
// written so far. A tolerant scan, never a parse (the text is cut anywhere). Inside a JSON string
// every quote is escaped, so a key pattern with bare quotes is always a key of the answer.

/** A room is counted once its `labelledArea` key is written (rooms are the only objects with it). */
const ROOM_KEY = /"labelledArea"\s*:/g
/** An opening is counted once its type is written (openings are the only objects with `type`). */
const OPENING_KEY = /"type"\s*:\s*"(?:door|window|passage)"/g

export interface Progress {
  rooms: number
  openings: number
}

export function progressOf(partialText: string): Progress {
  return {
    rooms: partialText.match(ROOM_KEY)?.length ?? 0,
    openings: partialText.match(OPENING_KEY)?.length ?? 0,
  }
}
