/**
 * Lets one request for a list's next page run at a time. The search says that it is fetching
 * only after the next render, and a list that draws twice before it (a fast scroll, rows being
 * measured on a slow machine) would ask again, which cancels the request on its way and sends
 * another: up to six for one scroll, out of the 60 a minute an account has.
 *
 * `list` is what the page is asked for (the search's data): a request for another list, after a
 * new filter, does not wait for the old one.
 */
export function createOneAtATime() {
  let running: unknown = null
  return (list: unknown, request: () => Promise<unknown>): boolean => {
    if (running !== null && running === list) return false
    running = list
    const done = () => {
      if (running === list) running = null
    }
    request().then(done, done)
    return true
  }
}
