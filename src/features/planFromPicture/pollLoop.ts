// Following a running reading: ask, wait, ask again, as one chain. "Now" (the browser back
// online, the person's "Try again") asks at once when nothing is out, and never starts a second
// chain while a request is. Plain timers, so it is tested without a browser.
import type { DraftStatus } from './remote'

export function startPolling(options: {
  ask: () => Promise<DraftStatus>
  every: number
  onStatus: (status: DraftStatus) => void
  onMiss: () => void
}): { now: () => void; stop: () => void } {
  // An object: `stop` may come while a request is out, which TypeScript cannot see.
  const run = { isStopped: false }
  const isStopped = () => run.isStopped
  let isAsking = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const ask = async () => {
    if (isStopped() || isAsking) return
    clearTimeout(timer)
    isAsking = true
    let goOn = true
    try {
      const status = await options.ask()
      if (isStopped()) return
      options.onStatus(status)
      goOn = status.state === 'running'
    } catch {
      if (isStopped()) return
      options.onMiss()
    } finally {
      isAsking = false
    }
    if (goOn && !isStopped())
      timer = setTimeout(() => void ask(), options.every)
  }

  void ask()
  return {
    now: () => void ask(),
    stop: () => {
      run.isStopped = true
      clearTimeout(timer)
    },
  }
}
