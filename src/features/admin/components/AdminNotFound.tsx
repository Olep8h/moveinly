import {
  DefaultGlobalNotFound,
  rootRouteId,
  useRouter,
} from '@tanstack/react-router'

/**
 * What the app shows for a path that does not exist, shown in place of the owner's page when the
 * server says "not found" to its requests: the root's not-found component, else the router's own.
 */
export function AdminNotFound() {
  const router = useRouter()
  const NotFound =
    router.routesById[rootRouteId].options.notFoundComponent ??
    router.options.defaultNotFoundComponent ??
    DefaultGlobalNotFound
  return <NotFound isNotFound routeId={rootRouteId} />
}
