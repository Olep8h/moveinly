// Which build of the app this is: set by Vite when the app is built (see `define` in vite.config.ts).
declare const __BUILD_COMMIT__: string | undefined
declare const __BUILD_TIME__: string | undefined

export interface BuildInfo {
  /** The short hash of the commit, with "+" when the build had uncommitted changes. */
  commit: string
  /** When it was built. */
  time: Date | null
}

/** The build this page runs. Outside a Vite build (unit tests) it is "dev" with no time. */
export function buildInfo(): BuildInfo {
  const commit = typeof __BUILD_COMMIT__ === 'string' ? __BUILD_COMMIT__ : 'dev'
  const time =
    typeof __BUILD_TIME__ === 'string' ? new Date(__BUILD_TIME__) : null
  return { commit, time: time && !Number.isNaN(time.getTime()) ? time : null }
}
