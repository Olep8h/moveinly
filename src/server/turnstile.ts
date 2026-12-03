// Cloudflare Turnstile: a fresh proof that a person is at a form, for what a bot would hammer
// (signing in, making accounts, having e-mails sent, a guest's feedback). The browser sends the
// widget's token in `x-turnstile-token`; Cloudflare says whether it is good, and a token is good once.
import { env } from 'cloudflare:workers'

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
/** Cloudflare answers in well under a second; a hanging check must not hold a request up. */
const TIMEOUT_MS = 8000
/** Tokens are a few hundred characters; Cloudflare's limit is 2048. */
const MAX_TOKEN_LENGTH = 2048

/** True when Turnstile confirms the request's token, or when the Worker has no secret (local development, tests). */
export async function checkTurnstile(request: Request): Promise<boolean> {
  const secret = env.TURNSTILE_SECRET
  if (typeof secret !== 'string' || secret === '') return true
  const token = request.headers.get('x-turnstile-token')
  if (!token || token.length > MAX_TOKEN_LENGTH) return false
  try {
    const answer = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        secret,
        response: token,
        remoteip: request.headers.get('cf-connecting-ip') ?? undefined,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const result: unknown = await answer.json()
    return (result as { success?: unknown } | null)?.success === true
  } catch {
    return false
  }
}
