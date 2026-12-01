// Saves of one setting, shown at once and sent one after another: the server takes them in the
// order they were made, and only the latest one decides what is shown.

/**
 * `read` is the value shown now, `show` shows another. `save` shows its value at once, sends it
 * after every earlier save has its answer, and shows what the server stored. An answer to a save
 * that is no longer the latest is not shown; when the latest fails, the value the server last
 * stored comes back (the one shown before the saves, if none was stored since).
 */
export function createSaveQueue<TValue>(
  read: () => TValue,
  show: (value: TValue) => void,
) {
  let tail: Promise<unknown> = Promise.resolve()
  let latest = 0
  let pending = 0
  let stored = read()

  return {
    async save(value: TValue, send: () => Promise<TValue>): Promise<TValue> {
      // With nothing on its way, what is shown is what the server has (it may have been read again).
      if (pending === 0) stored = read()
      pending += 1
      latest += 1
      const attempt = latest
      show(value)
      const request = tail.then(send)
      tail = request.catch(() => undefined)
      try {
        const answer = await request
        stored = answer
        if (attempt === latest) show(answer)
        return answer
      } catch (error) {
        if (attempt === latest) show(stored)
        throw error
      } finally {
        pending -= 1
      }
    },
  }
}
