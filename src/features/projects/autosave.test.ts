import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAutosave } from './autosave'

describe('autosave', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  /** A save function whose calls can be finished by hand. */
  function setup() {
    const calls: Array<{ value: string; finish: (error?: Error) => void }> = []
    const statuses: string[] = []
    const autosave = createAutosave<string>({
      delayMs: 500,
      save: (value) =>
        new Promise<void>((resolve, reject) => {
          calls.push({
            value,
            finish: (error) => (error ? reject(error) : resolve()),
          })
        }),
      onStatus: (status) => statuses.push(status),
    })
    return { autosave, calls, statuses }
  }

  it('saves once after changes have stopped coming', async () => {
    const { autosave, calls, statuses } = setup()
    autosave.schedule('a')
    autosave.schedule('b')
    await vi.advanceTimersByTimeAsync(499)
    expect(calls).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(calls.map((call) => call.value)).toEqual(['b'])
    calls[0].finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(statuses).toEqual(['pending', 'saving', 'saved'])
  })

  it('does not run two saves at once, and saves the latest value afterwards', async () => {
    const { autosave, calls } = setup()
    autosave.schedule('a')
    await vi.advanceTimersByTimeAsync(500)
    autosave.schedule('b')
    autosave.schedule('c')
    await vi.advanceTimersByTimeAsync(500)
    expect(calls).toHaveLength(1)
    calls[0].finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(calls.map((call) => call.value)).toEqual(['a', 'c'])
  })

  it('saves at once when flushed, and resolves when everything is stored', async () => {
    const { autosave, calls } = setup()
    autosave.schedule('a')
    let isDone = false
    void autosave.flush().then(() => (isDone = true))
    await vi.advanceTimersByTimeAsync(0)
    expect(calls.map((call) => call.value)).toEqual(['a'])
    expect(isDone).toBe(false)
    calls[0].finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(isDone).toBe(true)
  })

  it('has nothing to do when flushed with nothing pending', async () => {
    const { autosave, calls } = setup()
    await autosave.flush()
    expect(calls).toHaveLength(0)
  })

  it('reports a failed save and tries again with the next change or on retry', async () => {
    const { autosave, calls, statuses } = setup()
    autosave.schedule('a')
    await vi.advanceTimersByTimeAsync(500)
    calls[0].finish(new Error('quota'))
    await vi.advanceTimersByTimeAsync(0)
    expect(statuses.at(-1)).toBe('error')

    // The value that failed is not lost: a retry stores it.
    void autosave.retry()
    await vi.advanceTimersByTimeAsync(0)
    expect(calls.map((call) => call.value)).toEqual(['a', 'a'])
    calls[1].finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(statuses.at(-1)).toBe('saved')
  })

  it('tries again by itself after a failed save, waiting longer each time', async () => {
    const { autosave, calls, statuses } = setup()
    autosave.schedule('a')
    await vi.advanceTimersByTimeAsync(500)
    calls[0].finish(new Error('busy'))
    await vi.advanceTimersByTimeAsync(1999)
    expect(calls).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(calls).toHaveLength(2)
    calls[1].finish(new Error('busy'))
    await vi.advanceTimersByTimeAsync(3999)
    expect(calls).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(calls.map((call) => call.value)).toEqual(['a', 'a', 'a'])
    calls[2].finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(statuses.at(-1)).toBe('saved')
    // Back to normal: nothing more is tried.
    await vi.advanceTimersByTimeAsync(60_000)
    expect(calls).toHaveLength(3)
  })

  it('on closing, stores what is waiting and keeps trying until it is stored', async () => {
    const { autosave, calls } = setup()
    autosave.schedule('a')
    let result: boolean | null = null
    void autosave.close().then((isSaved) => (result = isSaved))
    await vi.advanceTimersByTimeAsync(0)
    expect(calls).toHaveLength(1)
    calls[0].finish(new Error('busy'))
    await vi.advanceTimersByTimeAsync(2000)
    expect(calls).toHaveLength(2)
    expect(result).toBeNull()
    calls[1].finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(result).toBe(true)

    // Closed: later changes are not its business any more.
    autosave.schedule('b')
    await vi.advanceTimersByTimeAsync(5000)
    expect(calls).toHaveLength(2)
  })

  it('gives up closing after a few failed attempts', async () => {
    const { autosave, calls } = setup()
    autosave.schedule('a')
    let result: boolean | null = null
    void autosave.close().then((isSaved) => (result = isSaved))
    for (let attempt = 0; attempt < 10; attempt++) {
      await vi.advanceTimersByTimeAsync(60_000)
      calls.at(-1)?.finish(new Error('quota'))
    }
    await vi.advanceTimersByTimeAsync(60_000)
    expect(result).toBe(false)
    expect(calls.length).toBeLessThanOrEqual(5)
  })

  it('stops for good when disposed', async () => {
    const { autosave, calls } = setup()
    autosave.schedule('a')
    autosave.dispose()
    await vi.advanceTimersByTimeAsync(1000)
    expect(calls).toHaveLength(0)
  })
})
