import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'

import { getContext } from './integrations/tanstack-query/root-provider'
import { toPublicUrl, toRouteUrl } from './lib/pageAddresses'
import { getLocale } from './paraglide/runtime'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  const context = getContext()

  const router = createTanStackRouter({
    routeTree,
    context,
    scrollRestoration: true,
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    // Routes are declared without a locale prefix; /cs/* is mapped onto them, and so is a public
    // page's own address in each language (`pageAddresses.ts`).
    rewrite: {
      input: ({ url }) => toRouteUrl(url),
      output: ({ url }) => toPublicUrl(url, getLocale()),
    },
  })

  setupRouterSsrQueryIntegration({ router, queryClient: context.queryClient })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
