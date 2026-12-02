// Politeness to a shop's servers when fetching many files: at most `perHost` requests at a time to
// one host, and each lane waits `pauseMs` after a request before the next (the style measurement's
// rules: two at a time, half a second). Other hosts do not wait for a busy one.

export function hostLanes(options: {
  perHost: number
  pauseMs: number
  wait: (ms: number) => Promise<void>
}): <T>(url: string, task: () => Promise<T>) => Promise<T> {
  const hosts = new Map<string, { busy: number; waiting: Array<() => void> }>()
  return async (url, task) => {
    const host = new URL(url).host
    let lanes = hosts.get(host)
    if (!lanes) {
      lanes = { busy: 0, waiting: [] }
      hosts.set(host, lanes)
    }
    const own = lanes
    // A lane is handed straight from one request to the next, so `busy` counts it once.
    if (own.busy < options.perHost) own.busy++
    else await new Promise<void>((resolve) => own.waiting.push(resolve))
    const release = () => {
      void options.wait(options.pauseMs).then(() => {
        const next = own.waiting.shift()
        if (next) next()
        else own.busy--
      })
    }
    try {
      return await task()
    } finally {
      release()
    }
  }
}
