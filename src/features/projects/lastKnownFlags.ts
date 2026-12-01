// The getting-started flags this browser last heard from each account, so that a list the person
// hid stays hidden while the account cannot be asked (offline). Kept in `localStorage`, per account.
import { z } from 'zod'
import type { GettingStartedFlags } from './gettingStartedRemote'

const KEY_PREFIX = 'moveinly:getting-started:'

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>

const flagsSchema = z.object({
  dismissed: z.boolean(),
  choseFromCatalogue: z.boolean(),
})

/** Reads and keeps the flags in `storage`; null or blocked storage keeps nothing. Never throws. */
export function createLastKnownFlags(storage: KeyValueStorage | null) {
  return {
    read(ownerId: string): GettingStartedFlags | null {
      try {
        const text = storage?.getItem(KEY_PREFIX + ownerId) ?? null
        if (text === null) return null
        const parsed = flagsSchema.safeParse(JSON.parse(text))
        return parsed.success ? parsed.data : null
      } catch {
        // Blocked storage, or not JSON: nothing is known.
        return null
      }
    },
    write(ownerId: string, flags: GettingStartedFlags): void {
      try {
        storage?.setItem(
          KEY_PREFIX + ownerId,
          JSON.stringify({
            dismissed: flags.dismissed,
            choseFromCatalogue: flags.choseFromCatalogue,
          }),
        )
      } catch {
        // No room, or blocked: the next visit asks the account again.
      }
    },
  }
}

/** The flags kept in this browser's `localStorage`. Browser only. */
export function browserLastKnownFlags() {
  let storage: KeyValueStorage | null
  try {
    storage = window.localStorage
  } catch {
    storage = null
  }
  return createLastKnownFlags(storage)
}
