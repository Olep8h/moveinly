import { describe, expect, it } from 'vitest'
import {
  STALE_RELOAD_GAP_MS,
  STALE_RELOAD_KEY,
  STALE_RELOAD_TRIES,
  STALE_RELOAD_WAIT_MS,
  staleChunkScript,
} from './staleChunks'

const NOTICE = { text: 'moveinly has just been updated.', action: 'Reload' }
const ORIGIN = 'https://moveinly.moveinly.workers.dev'
const PAGE = `<html><head><link rel="modulepreload" href="/assets/index-new.js"></head></html>`

type Listener = (event: Record<string, unknown>) => void
/** What the server answers for a path: a status and a body, or a failed request. */
type Server = (path: string) => { status: number; body?: string } | 'offline'

/** The new version is out whole: the page names its entry and the entry is there. */
const settledServer: Server = (path) =>
  path === '/projects' ? { status: 200, body: PAGE } : { status: 200 }

/** Runs the head script as the page does, on stand-ins for the browser, and gives the handles. */
function runScript({
  now = 1_000_000,
  stored = null as string | null,
  storageThrows = false,
  server = settledServer,
  entry = `${ORIGIN}/assets/index-old.js` as string | null,
} = {}) {
  const listeners = new Map<string, Listener>()
  const storage = new Map<string, string>()
  if (stored !== null) storage.set(STALE_RELOAD_KEY, stored)
  let reloads = 0
  const asked: string[] = []
  const waits: number[] = []
  const shown: Array<{ text: string; button: string }> = []
  const window = {
    addEventListener: (name: string, listener: Listener) =>
      listeners.set(name, listener),
  }
  const sessionStorage = {
    getItem: (key: string) => {
      if (storageThrows) throw new Error('SecurityError')
      return storage.get(key) ?? null
    },
    setItem: (key: string, value: string) => {
      if (storageThrows) throw new Error('SecurityError')
      storage.set(key, value)
    },
  }
  const location = {
    href: `${ORIGIN}/projects`,
    origin: ORIGIN,
    reload: () => (reloads += 1),
  }
  const fetch = (url: string) => {
    const path = new URL(url, location.href).pathname
    asked.push(path)
    const answer = server(path)
    if (answer === 'offline') return Promise.reject(new TypeError('offline'))
    return Promise.resolve({
      ok: answer.status >= 200 && answer.status < 300,
      text: () => Promise.resolve(answer.body ?? ''),
    })
  }
  const setTimeout = (callback: () => void, ms: number) => {
    waits.push(ms)
    queueMicrotask(callback)
  }
  const element = () => {
    const node = {
      textContent: '',
      children: [] as unknown[],
      style: {} as Record<string, string>,
      setAttribute: () => undefined,
      appendChild: (child: unknown) => node.children.push(child),
      addEventListener: () => undefined,
    }
    return node
  }
  const document = {
    body: {
      appendChild: (node: ReturnType<typeof element>) => {
        const [text, button] = node.children as Array<{ textContent: string }>
        shown.push({ text: text.textContent, button: button.textContent })
      },
    },
    createElement: element,
    addEventListener: () => undefined,
    querySelector: (selector: string) =>
      selector.startsWith('script') && entry !== null ? { src: entry } : null,
  }
  new Function(
    'window',
    'document',
    'sessionStorage',
    'location',
    'Date',
    'fetch',
    'setTimeout',
    staleChunkScript(NOTICE),
  )(
    window,
    document,
    sessionStorage,
    location,
    { now: () => now },
    fetch,
    setTimeout,
  )

  /** Fires an event and lets every check that follows from it run. */
  const fire = async (name: string, event: Record<string, unknown>) => {
    listeners.get(name)?.(event)
    await new Promise((resolve) => globalThis.setTimeout(resolve, 0))
  }
  return { fire, storage, reloads: () => reloads, shown, asked, waits }
}

const missingEntry = {
  target: { tagName: 'SCRIPT', src: `${ORIGIN}/assets/index-old.js` },
}

describe('the stale chunk guard', () => {
  it('reloads once when a file of the app is gone and notes when', async () => {
    const page = runScript({ now: 5_000_000 })
    await page.fire('error', missingEntry)
    expect(page.reloads()).toBe(1)
    expect(page.storage.get(STALE_RELOAD_KEY)).toBe('5000000')
  })

  it('reloads only once for many missing files on one page', async () => {
    const page = runScript()
    await page.fire('error', missingEntry)
    await page.fire('error', {
      target: { tagName: 'LINK', href: '/assets/session-old.js' },
    })
    expect(page.reloads()).toBe(1)
  })

  it('first asks the server for the page and the entry it names, so the reload gets the new version', async () => {
    const page = runScript()
    await page.fire('error', missingEntry)
    expect(page.asked).toEqual(['/projects', '/assets/index-new.js'])
    expect(page.waits).toEqual([])
  })

  it('waits while the server still names a file that is not there (a deploy under way)', async () => {
    let entryAsked = 0
    const page = runScript({
      server: (path) => {
        if (path === '/projects') return { status: 200, body: PAGE }
        entryAsked += 1
        return { status: entryAsked <= 2 ? 404 : 200 }
      },
    })
    await page.fire('error', missingEntry)
    expect(page.waits).toEqual([STALE_RELOAD_WAIT_MS, STALE_RELOAD_WAIT_MS])
    expect(page.reloads()).toBe(1)
  })

  it('waits while the server still serves the old page whose entry is gone, and reloads once the new one is out', async () => {
    let pageAsked = 0
    const page = runScript({
      server: (path) => {
        if (path === '/projects') {
          pageAsked += 1
          return {
            status: 200,
            body:
              pageAsked <= 2 ? PAGE.replace('index-new', 'index-old') : PAGE,
          }
        }
        return { status: path === '/assets/index-old.js' ? 404 : 200 }
      },
    })
    await page.fire('error', missingEntry)
    expect(page.waits).toEqual([STALE_RELOAD_WAIT_MS, STALE_RELOAD_WAIT_MS])
    expect(page.reloads()).toBe(1)
  })

  it('reloads after its tries when a deploy was seen but its new version never came whole', async () => {
    const page = runScript({
      server: (path) =>
        path === '/projects' ? { status: 200, body: PAGE } : { status: 404 },
    })
    await page.fire('error', missingEntry)
    expect(page.waits).toHaveLength(STALE_RELOAD_TRIES)
    expect(page.reloads()).toBe(1)
  })

  it('does nothing offline, and checks again on the next failure', async () => {
    let online = false
    const page = runScript({
      server: (path) => (online ? settledServer(path) : 'offline'),
    })
    await page.fire('vite:preloadError', { payload: new Error('offline') })
    expect(page.reloads()).toBe(0)
    expect(page.shown).toHaveLength(0)
    online = true
    await page.fire('vite:preloadError', { payload: new Error('gone') })
    expect(page.reloads()).toBe(1)
  })

  it('does nothing when the server names no entry, after its tries', async () => {
    const page = runScript({
      server: () => ({ status: 200, body: '<html></html>' }),
    })
    await page.fire('vite:preloadError', { payload: new Error('gone') })
    expect(page.waits).toHaveLength(STALE_RELOAD_TRIES)
    expect(page.reloads()).toBe(0)
    expect(page.shown).toHaveLength(0)
  })

  it('leaves a file the network did not bring to the app when no deploy happened: same entry, and it is there', async () => {
    const page = runScript({ entry: `${ORIGIN}/assets/index-new.js` })
    await page.fire('error', {
      target: { tagName: 'SCRIPT', src: `${ORIGIN}/assets/index-new.js` },
    })
    await page.fire('error', {
      target: {
        tagName: 'SCRIPT',
        src: `${ORIGIN}/assets/CatalogueFinder-a1.js`,
      },
    })
    // Each failure is looked at: the server is asked for the page and its entry both times.
    expect(page.asked).toEqual([
      '/projects',
      '/assets/index-new.js',
      '/projects',
      '/assets/index-new.js',
    ])
    expect(page.reloads()).toBe(0)
    expect(page.shown).toHaveLength(0)
  })

  it('does not reload again within a minute of the last time: it shows the notice', async () => {
    const now = 9_000_000
    const page = runScript({ now, stored: String(now - 10_000) })
    await page.fire('error', missingEntry)
    expect(page.reloads()).toBe(0)
    expect(page.shown).toEqual([{ text: NOTICE.text, button: NOTICE.action }])
  })

  it('reloads again once a minute has passed', async () => {
    const now = 9_000_000
    const page = runScript({
      now,
      stored: String(now - STALE_RELOAD_GAP_MS - 1),
    })
    await page.fire('error', missingEntry)
    expect(page.reloads()).toBe(1)
  })

  it('shows the notice instead of reloading when the tab cannot remember', async () => {
    const page = runScript({ storageThrows: true })
    await page.fire('error', missingEntry)
    expect(page.reloads()).toBe(0)
    expect(page.shown).toHaveLength(1)
  })

  it('leaves other failed files alone: a picture, a script of another place, the page itself', async () => {
    const page = runScript()
    await page.fire('error', {
      target: { tagName: 'IMG', src: '/assets/photo.png' },
    })
    await page.fire('error', {
      target: {
        tagName: 'SCRIPT',
        src: 'https://static.cloudflareinsights.com/assets/beacon.min.js',
      },
    })
    await page.fire('error', { target: {}, message: 'ReferenceError: x' })
    expect(page.reloads()).toBe(0)
    expect(page.shown).toHaveLength(0)
  })

  it('reloads when a lazily loaded part of the app cannot be fetched', async () => {
    const page = runScript()
    await page.fire('vite:preloadError', { payload: new Error('gone') })
    expect(page.reloads()).toBe(1)
  })

  it('reloads for a module that failed to load, in the words of each browser, and for nothing else', async () => {
    for (const message of [
      'Failed to fetch dynamically imported module: /assets/a.js',
      'error loading dynamically imported module: /assets/a.js',
      'Importing a module script failed.',
    ]) {
      const page = runScript()
      await page.fire('unhandledrejection', { reason: new TypeError(message) })
      expect(page.reloads()).toBe(1)
    }
    const page = runScript()
    await page.fire('unhandledrejection', { reason: new Error('network down') })
    await page.fire('unhandledrejection', { reason: undefined })
    expect(page.reloads()).toBe(0)
  })
})
