import type { Route } from '@playwright/test'

/** How the stand-in answers `POST /api/feedback`: a status and the `status` name in the body. */
export interface FeedbackAnswer {
  status: number
  name: string
}

/** A message as the stand-in received it. */
export interface SentFeedback {
  /** The `data` part, parsed. */
  data: Record<string, unknown>
  screenshot: { name: string; type: string; size: number } | null
  /** A guest's Turnstile proof (`x-turnstile-token`), if any. */
  token: string | null
}

/**
 * Stands in for the feedback form's server: `GET /api/feedback/context` gives `country`;
 * `POST /api/feedback` reads the multipart body as the server would, keeps it in `sent` when
 * `answer` takes it (2xx), and answers with `answer`.
 */
export async function answerFeedback(
  route: Route,
  options: {
    country: string | null
    answer: FeedbackAnswer
    sent: SentFeedback[]
  },
) {
  const request = route.request()
  const { pathname } = new URL(request.url())
  if (pathname.endsWith('/api/feedback/context'))
    return route.fulfill({ json: { country: options.country } })
  if (!pathname.endsWith('/api/feedback') || request.method() !== 'POST')
    return route.fulfill({ status: 404, json: { status: 'not-found' } })

  const body = request.postDataBuffer() ?? Buffer.alloc(0)
  const form = await new Response(new Uint8Array(body), {
    headers: { 'content-type': request.headers()['content-type'] ?? '' },
  }).formData()
  const data = form.get('data')
  const file = form.get('screenshot')
  if (options.answer.status < 300)
    options.sent.push({
      data:
        typeof data === 'string'
          ? (JSON.parse(data) as Record<string, unknown>)
          : {},
      screenshot:
        file instanceof Blob
          ? {
              name: file instanceof File ? file.name : '',
              type: file.type,
              size: file.size,
            }
          : null,
      token: request.headers()['x-turnstile-token'] ?? null,
    })
  return route.fulfill({
    status: options.answer.status,
    json: { status: options.answer.name },
  })
}
