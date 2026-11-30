import { useEffect, useState } from 'react'

/**
 * The result set (`key`) whose rows have already come in: it becomes `key` right after that set
 * is first shown, so rows mounted later (the virtual list scrolling) see it as played.
 */
export function usePlayedKey(key: string, isShown: boolean): string | null {
  const [playedKey, setPlayedKey] = useState<string | null>(null)
  useEffect(() => {
    if (isShown && playedKey !== key) setPlayedKey(key)
  }, [isShown, playedKey, key])
  return playedKey
}
