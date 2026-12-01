import { describe, expect, it } from 'vitest'
import { createSaveQueue } from './saveQueue'

/** A request whose answer the test gives when it wants to. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

function setUp(initial: string) {
  let shown = initial
  const sent: string[] = []
  const answers = new Map<string, ReturnType<typeof deferred<string>>>()
  const queue = createSaveQueue<string>(
    () => shown,
    (value) => {
      shown = value
    },
  )
  const save = (value: string) => {
    const answer = deferred<string>()
    answers.set(value, answer)
    const done = queue.save(value, () => {
      sent.push(value)
      return answer.promise
    })
    done.catch(() => undefined)
    return done
  }
  return { save, sent, answers, shown: () => shown }
}

describe('createSaveQueue', () => {
  it('shows the value at once and keeps what the server stored', async () => {
    const t = setUp('cz')
    const done = t.save('sk')
    expect(t.shown()).toBe('sk')
    await settle()
    t.answers.get('sk')!.resolve('sk')
    await expect(done).resolves.toBe('sk')
    expect(t.shown()).toBe('sk')
  })

  it('sends one save after another', async () => {
    const t = setUp('cz')
    void t.save('sk')
    void t.save('cz')
    await settle()
    expect(t.sent).toEqual(['sk'])
    t.answers.get('sk')!.resolve('sk')
    await settle()
    expect(t.sent).toEqual(['sk', 'cz'])
  })

  it('puts back what the server has when the latest save fails', async () => {
    const t = setUp('cz')
    const done = t.save('sk')
    await settle()
    t.answers.get('sk')!.reject(new Error('down'))
    await expect(done).rejects.toThrow('down')
    expect(t.shown()).toBe('cz')
  })

  // An older save failing must not put an old value over a newer choice.
  it('ignores an older save that fails', async () => {
    const t = setUp('cz')
    const first = t.save('sk')
    const second = t.save('cz-2')
    await settle()
    t.answers.get('sk')!.reject(new Error('down'))
    await expect(first).rejects.toThrow('down')
    expect(t.shown()).toBe('cz-2')
    await settle()
    t.answers.get('cz-2')!.resolve('cz-2')
    await expect(second).resolves.toBe('cz-2')
    expect(t.shown()).toBe('cz-2')
  })

  it('ignores an older answer that says another value', async () => {
    const t = setUp('cz')
    void t.save('sk')
    void t.save('cz-2')
    await settle()
    t.answers.get('sk')!.resolve('sk')
    await settle()
    expect(t.shown()).toBe('cz-2')
  })

  // The server holds the older save's value when the newer one fails: that is what is shown.
  it('puts back the last stored value when a newer save fails', async () => {
    const t = setUp('cz')
    void t.save('sk')
    const second = t.save('cz-2')
    await settle()
    t.answers.get('sk')!.resolve('sk')
    await settle()
    t.answers.get('cz-2')!.reject(new Error('down'))
    await expect(second).rejects.toThrow('down')
    expect(t.shown()).toBe('sk')
  })
})
