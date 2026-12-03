import { Skeleton } from '#/components/states/Skeleton'

/**
 * The product view while its product comes: the gallery's square, the name and the shop, in the
 * shared shimmer. Decorative: the view's own status line says it is loading.
 */
export function ProductViewSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <Skeleton className="mx-auto aspect-square w-full max-w-80 rounded-xl" />
      <Skeleton className="h-5 w-3/4 rounded" />
      <Skeleton className="h-4 w-1/3 rounded" />
    </div>
  )
}
