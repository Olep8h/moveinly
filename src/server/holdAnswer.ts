import { isAppRequest } from './siteRequests'

/**
 * Keeps a request alive until the app has its answer, also when the visitor leaves first.
 *
 * Cloudflare ends the request of a visitor who left, and a promise made by an ended request never
 * settles. TanStack keeps two such promises for the isolate's whole life: the loading of the app's
 * code (`getEntries`, an isolate's first request of any kind) and of each page's own code
 * (`lazyRouteComponent`). A visitor who left while one was on its way broke that page, or every
 * page, with a 500 until the isolate was replaced (2026-12-15, e2e/cut-request.spec.ts).
 *
 * Held is only the answer, never its body, and it costs nothing when the visitor stays: the promise
 * settles as the answer is sent. An app's own request loads no page, so it is held only until the
 * isolate has answered once; after that a cancelled search is dropped as before.
 *
 * It relies on `request.signal` not following the visitor (the flag `enable_request_signal`, off):
 * with it on, TanStack gives up the answer at once, before the code is there. The e2e test runs
 * with the site's own flags and fails then.
 */
export function createAnswerHold(
  waitUntil: (promise: Promise<unknown>) => void,
) {
  let hasAnswered = false
  return (pathname: string, answer: Promise<Response>): Promise<Response> => {
    if (!hasAnswered || !isAppRequest(pathname))
      waitUntil(
        answer.then(
          () => {
            hasAnswered = true
          },
          // The caller has the failure.
          () => undefined,
        ),
      )
    return answer
  }
}
