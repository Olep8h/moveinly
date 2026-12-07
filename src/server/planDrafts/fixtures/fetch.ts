// A stand-in for `fetch` that answers the Messages API with a made-up stream or error, and keeps
// what it was asked.
import { bodyOf } from './streams'

export interface StandInCall {
  url: string
  headers: Record<string, string>
  body: Record<string, unknown>
}

export type StandInAnswer =
  | { stream: string; failAfter?: number }
  | { status: number; text: string }
  | { network: true }

export function standInFetch(answer: StandInAnswer | (() => StandInAnswer)) {
  const calls: StandInCall[] = []
  const fetch = (url: string, init: RequestInit): Promise<Response> => {
    calls.push({
      url,
      headers: Object.fromEntries(new Headers(init.headers).entries()),
      body: JSON.parse(String(init.body)) as Record<string, unknown>,
    })
    const now = typeof answer === 'function' ? answer() : answer
    if ('network' in now) return Promise.reject(new TypeError('fetch failed'))
    if ('status' in now)
      return Promise.resolve(new Response(now.text, { status: now.status }))
    return Promise.resolve(
      new Response(bodyOf(now.stream, 211, now.failAfter), {
        status: 200,
        headers: { 'content-type': 'text/event-stream' },
      }),
    )
  }
  return { fetch, calls }
}
