/**
 * The home page's step demos (owner, 2026-12-05): when a step that has something to show is opened,
 * its picture shows it once by itself (at most 5 s), then hands it over ("Your turn", "Replay").
 * While the steps play by themselves the next one waits for the demo (`autoplay/dwell.ts`) and Pause
 * holds it; a click or a key ends a demo at once; under reduced motion there is none. Once per page: the memory is this module, nothing is stored.
 */

/** Every demo ends by then. */
export const DEMO_MAX_MS = 5000

export interface DemoMemory {
  shouldPlay: (id: string, prefersReducedMotion: boolean) => boolean
  notePlayed: (id: string) => void
}

export function createDemoMemory(): DemoMemory {
  const played = new Set<string>()
  return {
    shouldPlay: (id, prefersReducedMotion) =>
      !prefersReducedMotion && !played.has(id),
    notePlayed: (id) => {
      played.add(id)
    },
  }
}

/** The page's memory of the demos it has played. */
export const homeDemos = createDemoMemory()
