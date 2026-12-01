// The account this browser last saw signed in. When the auth service cannot be asked (offline,
// a timeout, an error), the app goes on as this account rather than lock a person out of their
// own plans. It opens nothing on the server: every request there is checked by its own session.
import { z } from 'zod'
import type { SessionUser } from './session'

/** Where this browser keeps the remembered account. */
export const REMEMBERED_ACCOUNT_KEY = 'moveinly:account'

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const rememberedSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
})

/** The remembered account, or null: none, a value that does not read, or blocked storage. */
export function rememberedAccount(
  storage: KeyValueStorage,
): SessionUser | null {
  try {
    const text = storage.getItem(REMEMBERED_ACCOUNT_KEY)
    if (text === null) return null
    const parsed = rememberedSchema.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/** Keeps the id, e-mail and name only. Never throws. */
export function rememberAccount(storage: KeyValueStorage, user: SessionUser) {
  try {
    storage.setItem(
      REMEMBERED_ACCOUNT_KEY,
      JSON.stringify({ id: user.id, email: user.email, name: user.name }),
    )
  } catch {
    // Blocked storage: the app then simply has no account to fall back on.
  }
}

/** Never throws. */
export function forgetAccount(storage: KeyValueStorage) {
  try {
    storage.removeItem(REMEMBERED_ACCOUNT_KEY)
  } catch {
    // Blocked storage holds nothing to forget.
  }
}
