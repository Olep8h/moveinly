import { expect, test } from '@playwright/test'
import { startBuiltWorker } from './support/workerd'
import type { SlowImport } from './support/workerd'

// A visitor who leaves while a fresh isolate is still loading code must not break it for the next
// ones (src/server/holdAnswer.ts). Cloudflare ends the visitor's request at once, and a promise made
// by an ended request never settles; TanStack keeps such promises for the isolate's whole life.
// No browser here: the built Worker runs in workerd itself, once, in the Chromium job.
test.skip(!process.env.CI, 'needs the production build (CI=1)')
test.skip(({ browserName }) => browserName !== 'chromium', 'no browser in it')

/** The code of one page (`lazyRouteComponent` keeps the promise). */
const PAGE: SlowImport = { file: /^index\.js$/, chunk: 'account', ms: 1500 }
/**
 * What an isolate's first request still loads (`cachedEntries` of TanStack Start): its start entry,
 * a stand-in here. The app's own code comes with the Worker (src/server.ts).
 */
const APP: SlowImport = { file: /^index\.js$/, chunk: 'start', ms: 1500 }

const cases = [
  { name: "a page's code", slow: PAGE, first: '/account' },
  { name: "the app's code, for a page", slow: APP, first: '/account' },
  {
    name: "the app's code, for the API",
    slow: APP,
    first: '/api/feedback/context',
  },
]

for (const { name, slow, first } of cases)
  test(`a request cut while it loads ${name} leaves the pages working`, async () => {
    const worker = await startBuiltWorker(
      test.info().outputPath('worker'),
      slow,
    )
    try {
      await worker.leaveWhileLoading(first)
      expect(await worker.statusOf('/account')).toBe(200)
      expect(await worker.statusOf('/cs/account')).toBe(200)
      expect(await worker.statusOf('/style')).toBe(200)
    } finally {
      await worker.stop()
    }
  })
