import type { ProductImageCache } from './proxy'

/**
 * The Worker's cache of its zone (`caches.default`); null where there is none (Node, tests).
 * The browser's types know `caches` without `default`, so it is looked up with care.
 */
export function workerCache(
  scope: { caches?: unknown } = globalThis,
): ProductImageCache | null {
  const storage = scope.caches
  if (
    typeof storage !== 'object' ||
    storage === null ||
    !('default' in storage)
  )
    return null
  const cache: unknown = storage.default
  return typeof cache === 'object' &&
    cache !== null &&
    'match' in cache &&
    typeof cache.match === 'function' &&
    'put' in cache &&
    typeof cache.put === 'function'
    ? (cache as ProductImageCache)
    : null
}
