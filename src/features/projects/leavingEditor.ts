/**
 * Whether the editor is being left with the transition back to the project's card (A1): the
 * canvas's stand-in then shows the plan where the canvas has it now, so the transition can carry
 * that picture into the card. A tiny store of its own: the header that leaves and the canvas that
 * answers are far apart in the tree.
 */
let leaving = false
const listeners = new Set<() => void>()

export function isLeavingEditor(): boolean {
  return leaving
}

export function setLeavingEditor(value: boolean): void {
  if (leaving === value) return
  leaving = value
  for (const listener of listeners) listener()
}

export function subscribeLeavingEditor(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
