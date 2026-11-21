import { useCallback, useRef, useState } from 'react'
import { getLocale } from '#/paraglide/runtime'
import { lookUpProductFn } from './lookup'
import type { ProductDraft } from '#/server/products/parse'

export type LookupState =
  | 'idle'
  | 'loading'
  | 'found'
  /** The page gave a name, but no price: probably not all of it could be read. */
  | 'partial'
  | 'invalid-url'
  | 'unreachable'
  | 'nothing-found'
  | 'slow-down'

/**
 * Reads a product from a shop's page by its link. `look` resolves to what was found, or null;
 * `state` says how the last attempt went. An answer to a link that was asked about before the
 * latest one is dropped.
 */
export function useProductLookup() {
  const [state, setState] = useState<LookupState>('idle')
  const latestRef = useRef(0)

  const look = useCallback(
    async (url: string): Promise<ProductDraft | null> => {
      const attempt = ++latestRef.current
      setState('loading')
      let result: Awaited<ReturnType<typeof lookUpProductFn>>
      try {
        result = await lookUpProductFn({ data: { url, locale: getLocale() } })
      } catch {
        // Our own server could not be reached: for the user the same as a shop that did not answer.
        result = { status: 'unreachable' }
      }
      if (attempt !== latestRef.current) return null
      if (result.status !== 'ok') setState(result.status)
      else setState(result.product.price === undefined ? 'partial' : 'found')
      return result.status === 'ok' ? result.product : null
    },
    [],
  )

  const reset = useCallback(() => {
    latestRef.current += 1
    setState('idle')
  }, [])

  return { state, look, reset }
}
